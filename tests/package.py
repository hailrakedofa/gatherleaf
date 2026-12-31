"""Black-box release checks. Only shipped sample inputs are used; requires Node 18+."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
# Independent record of the release contract (including this regression test).
EXPECTED = {
    "Gatherleaf.html", "LICENSE", "README.md", "cli.cjs", "package.json",
    "docs/QA.md", "docs/design.md", "docs/roadmap.md",
    "examples/first-week.gatherleaf.json", "examples/support-v1.md", "examples/support-v2.md",
    "scripts/build.cjs", "scripts/package.py",
    "src/core.js", "src/demo.js", "src/index.html", "src/style.css", "src/ui.js",
    "tests/browser.py", "tests/cli.test.cjs", "tests/core.test.cjs", "tests/package.py", "tests/print.py",
}


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        self.repo = self.base / "checkout"
        for rel in EXPECTED:
            dest = self.repo / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / rel, dest)

    def package(self, name):
        return subprocess.run(
            [sys.executable, "scripts/package.py", str(self.base / name)],
            cwd=self.repo, capture_output=True, text=True, check=False,
        )

    def check_archive(self, name):
        with zipfile.ZipFile(self.base / name) as archive:
            self.assertEqual(archive.namelist(), ["Gatherleaf/" + rel for rel in sorted(EXPECTED)])
            for rel in EXPECTED:
                entry = archive.getinfo("Gatherleaf/" + rel)
                self.assertEqual(archive.read(entry), (self.repo / rel).read_bytes(), rel)
                self.assertEqual(entry.external_attr >> 16, 0o100755 if rel == "cli.cjs" else 0o100644)
        return (self.base / name).read_bytes()

    def cli(self, *args, output=None, code=0):
        result = subprocess.run(["node", "cli.cjs", *args], cwd=self.repo, capture_output=True)
        self.assertEqual(result.returncode, code, result.stderr)
        if output:
            self.assertTrue(result.stdout)
            (self.repo / output).write_bytes(result.stdout)
        return result.stdout

    def test_clean_and_worked_checkouts_ship_identical_bytes(self):
        result = self.package("clean.zip")
        self.assertEqual(result.returncode, 0, result.stderr)
        clean = self.check_archive("clean.zip")
        self.cli("new", "Support handoff", output="01.json")
        self.cli("import", "01.json", "support", "2", "examples/support-v1.md", output="02.json")
        self.cli("add", "02.json", "support", "start", "escalate", output="03.json")
        self.cli("refresh", "03.json", "support", "examples/support-v2.md", output="04.json")
        self.assertIn(b"support/escalate", self.cli("status", "04.json", code=3))
        self.assertIn(b"+ ", self.cli("diff", "04.json", "support/escalate"))
        self.cli("accept", "04.json", "support/escalate", output="05.json")
        self.assertIn(b"Support handoff", self.cli("build", "05.json", "html", output="handoff.html"))
        (self.repo / "docs" / "unpublished-notes.md").write_text("synthetic editing notes")
        result = self.package("worked.zip")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(clean, self.check_archive("worked.zip"))

    def test_missing_input_no_new_zip_and_prior_zip_preserved(self):
        result = self.package("prior.zip")
        self.assertEqual(result.returncode, 0, result.stderr)
        before = self.check_archive("prior.zip")
        (self.repo / "tests" / "print.py").unlink()  # final required member
        result = self.package("missing.zip")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("tests/print.py", result.stderr)
        self.assertFalse((self.base / "missing.zip").exists())
        self.assertNotEqual(self.package("prior.zip").returncode, 0)
        self.assertEqual((self.base / "prior.zip").read_bytes(), before)

    def link_or_skip(self, link, dest, directory=False):
        try:
            link.symlink_to(dest, target_is_directory=directory)
        except (OSError, NotImplementedError) as error:
            self.skipTest(f"No symlink support for this user: {error}")

    def test_extra_link_ignored_but_required_link_rejected(self):
        extra = self.base / "not-product.txt"
        extra.write_text("Synthetic alternate file.")
        self.link_or_skip(self.repo / "docs" / "uncatalogued.md", extra)
        self.assertEqual(self.package("extra.zip").returncode, 0)
        self.check_archive("extra.zip")
        required = self.repo / "docs" / "QA.md"
        required.unlink()
        self.link_or_skip(required, extra)
        result = self.package("linked.zip")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("docs/QA.md", result.stderr)
        self.assertFalse((self.base / "linked.zip").exists())

    def test_required_directory_may_not_be_a_link(self):
        original = self.base / "other-docs"
        docs = self.repo / "docs"
        docs.rename(original)
        self.link_or_skip(docs, original, directory=True)
        result = self.package("linked-directory.zip")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("docs/", result.stderr)
        self.assertFalse((self.base / "linked-directory.zip").exists())


if __name__ == "__main__":
    unittest.main()
