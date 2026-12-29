"""Optional actual printer test (Playwright Chromium + pypdf). No user files."""
from pathlib import Path
import os, tempfile, subprocess, json
from playwright.sync_api import sync_playwright
from pypdf import PdfReader
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as td:
    out=Path(td)
    def cli(*args,stdin=""):
        res=subprocess.run(["node",str(root/"cli.cjs"),*args],input=stdin,text=True,encoding="utf-8",capture_output=True,check=True);return res.stdout
    text="\n".join("## Procedure %03d {#s%03d}\nControl marker G%03dZ. Inspect the result before moving on.\nSee [[ops/s%03d]].\n\n- Record the observation.\n- Confirm the handoff.\n"%(i,i,i,(i+1)%80) for i in range(80))
    path=out/"ops.md";path.write_text(text,encoding="utf-8")
    work=cli("new","Operations volume");work=cli("import","-","ops","2",str(path),stdin=work);work=cli("add","-","ops",*["s%03d"%i for i in range(80)],stdin=work)
    doc=cli("build","-","html",stdin=work);(out/"print.html").write_text(doc,encoding="utf-8")
    with sync_playwright() as pw:
        opts={"headless":True}
        if os.getenv("CHROME_BIN"):opts["executable_path"]=os.environ["CHROME_BIN"]
        b=pw.chromium.launch(**opts);p=b.new_page();p.goto((out/"print.html").as_uri())
        assert p.locator("section").count()==80
        assert p.evaluate("Array.from(document.querySelectorAll('a[href]')).every(a=>document.getElementById(a.hash.slice(1)))")
        p.pdf(path=str(out/"print.pdf"),format="A4",prefer_css_page_size=True);b.close()
    pdf=PdfReader(out/"print.pdf");s=" ".join(page.extract_text() for page in pdf.pages)
    assert len(pdf.pages)>5
    assert all(s.count("G%03dZ"%i)==1 for i in range(80))
    print("PASS: 80 sections, 160 working anchors and 80 unique body markers printed once across",len(pdf.pages),"A4 pages.")
