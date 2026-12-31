"""Optional UI QA: pip install playwright; playwright install chromium.
Set CHROME_BIN to an existing Chromium executable and QA_DIR for PNGs (optional)."""
import json, os, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get("QA_DIR", tempfile.mkdtemp(prefix="gatherleaf-browser-")))
OUT.mkdir(parents=True,exist_ok=True)
URL=(ROOT/"Gatherleaf.html").as_uri()
def assert_focus_contrast(page, *surfaces):
    """Measure the actual computed chrome and its known adjacent surfaces."""
    def luminance(rgb):
        channels=[c/255 for c in rgb]
        return sum(w*(c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4)
                   for w,c in zip((0.2126,0.7152,0.0722),channels))
    style=page.evaluate("""() => {
      const el=document.activeElement, style=getComputedStyle(el);
      return {visible:el.matches(':focus-visible'),outline:style.outlineColor,
              width:parseFloat(style.outlineWidth),kind:style.outlineStyle};
    }""")
    assert style["visible"] and style["width"]>=3 and style["kind"]=="solid",style
    outline=tuple(int(s.strip()) for s in style["outline"].split("(")[1].rstrip(")").split(","))
    for surface in surfaces:
        rgb=bytes.fromhex(surface[1:]); light,dark=sorted((luminance(outline),luminance(rgb)),reverse=True)
        assert (light+0.05)/(dark+0.05)>=3,(style,surface)

def keyboard_and_dialogs(browser, width, mobile):
    """Navigate the real outline and both file dialogs without a mouse."""
    ctx=browser.new_context(viewport={"width":width,"height":844},is_mobile=mobile,has_touch=mobile)
    try:
        page=ctx.new_page();page.goto(URL)
        expect(page.locator(".paper h2")).to_have_text("Start here")
        press=page.keyboard.press
        press("Tab");expect(page.locator(".skip")).to_be_focused()
        press("Tab");expect(page.locator("#files")).to_be_focused()
        mast_background=page.locator(".mast").evaluate("el => getComputedStyle(el).backgroundColor")
        assert mast_background=="rgb(24, 61, 46)"
        assert_focus_contrast(page, "#183d2e")
        press("Enter");expect(page.get_by_role("dialog",name="Workspace files",exact=True)).to_be_visible()
        press("Escape");expect(page.locator("#files")).to_be_focused()
        press("Shift+Tab");press("Enter");expect(page.locator("#workspace")).to_be_focused()
        press("Tab");expect(page.get_by_role("button",name="Add sections",exact=True)).to_be_focused()
        rows=page.locator('[data-do="pick"]')
        press("Tab");expect(rows.nth(0)).to_be_focused()
        press("Tab");expect(rows.nth(1)).to_be_focused()
        press("Enter");expect(page.locator(".paper h2")).to_have_text("Ask for a review")
        assert_focus_contrast(page, "#e5ebe0", "#d7e1c9")
        expect(rows.nth(1)).to_have_attribute("aria-current","true")
        expect(rows.nth(1)).to_be_focused()
        press("Tab");expect(rows.nth(2)).to_be_focused()
        press("Space");expect(page.locator(".paper h2")).to_have_text("Before handoff")
        expect(rows.nth(2)).to_be_focused()
        assert_focused_rail_row_visible(page)
        press("Shift+Tab");expect(rows.nth(1)).to_be_focused()
        # From an outline action, a new view lands on its content heading.
        add_sections=page.get_by_role("button",name="Add sections",exact=True)
        add_sections.focus();press("Enter")
        expect(page.locator(".paper h2")).to_be_focused()
        expect(page.locator(".paper h2")).to_have_text("working-agreement.md")
        assert_focus_contrast(page, "#fffdf5")
        # Select both sources, including re-selecting the second one, with
        # Enter/Space. Tab and Shift+Tab must continue from the actual row.
        opener=page.get_by_role("button",name="Import file",exact=True)
        source_rows=page.locator('[data-do="src"]')
        opener.focus();press("Tab");expect(source_rows.nth(0)).to_be_focused()
        press("Tab");expect(source_rows.nth(1)).to_be_focused()
        for key in ("Enter","Space"):
            press(key);expect(page.locator(".paper h2")).to_have_text("release-practice.md")
            expect(source_rows.nth(1)).to_have_attribute("aria-current","true")
            expect(source_rows.nth(1)).to_be_focused()
            assert_focus_contrast(page, "#e5ebe0", "#d7e1c9")
            assert_focused_rail_row_visible(page)
            press("Tab");expect(page.get_by_role("button",name="Refresh from file",exact=True)).to_be_focused()
            assert_focus_contrast(page, "#fffdf5")
            press("Shift+Tab");expect(source_rows.nth(1)).to_be_focused()
        press("Shift+Tab");press("Enter")
        expect(page.locator(".paper h2")).to_have_text("working-agreement.md")
        expect(source_rows.nth(0)).to_be_focused()
        press("Tab");expect(source_rows.nth(1)).to_be_focused()
        opener.focus();press("Enter")
        dialog=page.get_by_role("dialog",name="Import a source",exact=True)
        expect(dialog).to_be_visible()
        submit=dialog.get_by_role("button",name="Import source",exact=True)
        submit.focus();press("Enter")
        expect(dialog.get_by_role("alert")).to_have_text("Choose a file first.")
        press("Escape");expect(opener).to_be_focused()

        # The same section has two different review items (changed + note).
        # Do not accidentally select the first occurrence of a duplicate ref.
        tab=page.locator("#reviewTab");tab.focus();press("Enter");expect(tab).to_be_focused()
        assert_focus_contrast(page, "#edf0e4", "#d8e4c9")
        queue=page.locator(".rail [data-do=detail]")
        expect(queue).to_have_count(2)
        assert queue.nth(0).get_attribute("data-key")==queue.nth(1).get_attribute("data-key")=="team/review"
        queue.nth(0).focus();press("Tab");expect(queue.nth(1)).to_be_focused()
        for key in ("Enter","Space"):
            press(key);expect(queue.nth(1)).to_be_focused()
            expect(page.locator(".paper h2")).to_have_text("Ask for a review")
            assert_focus_contrast(page, "#e5ebe0")
            assert_focused_rail_row_visible(page)
            press("Tab");expect(page.get_by_role("button",name="Accept source revision")).to_be_focused()
            assert_focus_contrast(page, "#fffdf5")
            press("Shift+Tab");expect(queue.nth(1)).to_be_focused()
        press("Shift+Tab");press("Enter");expect(queue.nth(0)).to_be_focused()
        press("Tab");expect(queue.nth(1)).to_be_focused()

        # Output links also repeat the reference. They change views, so
        # keyboard activation lands at the review heading, not the first
        # item in the new rail; pointer activation does not move to the heading.
        tab=page.locator("#exportTab");tab.focus();press("Enter");expect(tab).to_be_focused()
        links=page.locator(".rail [data-do=detail]")
        expect(links).to_have_count(2)
        expect(page.get_by_role("button",name="Download print HTML")).to_be_disabled()
        links.nth(0).focus();press("Tab");expect(links.nth(1)).to_be_focused()
        assert_focus_contrast(page, "#e5ebe0")
        press("Space");expect(page.locator(".paper h2")).to_be_focused()
        expect(page.locator(".paper h2")).to_have_text("Ask for a review")
        press("Tab");expect(page.get_by_role("button",name="Accept source revision")).to_be_focused()
        page.locator("#exportTab").click();links.nth(0).click()
        expect(page.locator(".paper h2")).to_have_text("Ask for a review")
        expect(page.locator(".paper h2")).not_to_be_focused()

        # State transitions still leave a usable keyboard path.
        accept=page.get_by_role("button",name="Accept source revision")
        accept.focus();press("Enter")
        expect(page.locator(".paper")).to_contain_text("matches the current source")
        expect(page.locator("#workspace")).to_be_focused()
        checkbox=page.locator("#note-0")
        checkbox.focus();press("Space");expect(checkbox).to_be_checked();expect(checkbox).to_be_focused()
        assert_focus_contrast(page, "#fffdf5")
        page.locator("#exportTab").focus();press("Enter")
        expect(page.get_by_role("button",name="Download print HTML")).to_be_enabled()
    finally:
        ctx.close()

def long_rail_keyboard(browser,width,mobile):
    """A rebuilt scrollable mobile rail must not hide the focused selection."""
    ctx=browser.new_context(viewport={"width":width,"height":844},is_mobile=mobile,has_touch=mobile)
    try:
        p=ctx.new_page();p.goto(URL)
        expect(p.locator(".paper h2")).to_have_text("Start here")
        # Synthetic content via the app's real model, loaded through its file dialog.
        fixture=p.evaluate(r"""() => {
          let w=Gatherleaf.workspace("Many chapters");
          for(let i=0;i<16;i++){
            const id="s"+i;
            w=Gatherleaf.apply(w,{type:"import",id,name:"Chapter "+i+".md",level:2,raw:"## Chapter "+i+" {#start}\nRead this section."});
            w=Gatherleaf.apply(w,{type:"add",id,keys:["start"]});
            w=Gatherleaf.apply(w,{type:"note",ref:id+"/start",text:"Confirm chapter "+i});
          }
          w=Gatherleaf.apply(w,{type:"note",ref:"s13/start",text:"Second task for this chapter"});
          return JSON.stringify(w);
        }""")
        p.locator("#files").click()
        p.locator("#workspaceFile").set_input_files({"name":"many.json","mimeType":"application/json","buffer":fixture.encode()})
        p.get_by_role("button",name="Replace with selected file").click();expect(p.locator("#title")).to_have_text("Many chapters")
        press=p.keyboard.press
        p.locator("#sourcesTab").focus();press("Enter")
        items=p.locator(".rail [data-do=src]")
        items.nth(13).focus();press("Tab");expect(items.nth(14)).to_be_focused()
        press("Enter");expect(items.nth(14)).to_be_focused()
        expect(p.locator(".paper h2")).to_have_text("Chapter 14.md")
        assert_focused_rail_row_visible(p)
        press("Tab");expect(items.nth(15)).to_be_focused()
        press("Space");expect(items.nth(15)).to_be_focused()
        assert_focused_rail_row_visible(p)
        p.locator("#reviewTab").focus();press("Enter")
        queue=p.locator(".rail [data-do=detail]")
        expect(queue).to_have_count(17)
        duplicates=p.locator('.rail [data-do=detail][data-key="s13/start"]')
        expect(duplicates).to_have_count(2)
        duplicates.nth(0).focus();press("Tab");expect(duplicates.nth(1)).to_be_focused()
        press("Enter");expect(duplicates.nth(1)).to_be_focused()
        assert_focused_rail_row_visible(p)
        press("Space");expect(duplicates.nth(1)).to_be_focused()
        assert_focused_rail_row_visible(p)
        press("Shift+Tab");expect(duplicates.nth(0)).to_be_focused()
    finally:
        ctx.close()

def assert_focused_rail_row_visible(page):
    assert page.evaluate("""() => {
      const el=document.activeElement, rail=el.closest(".rail ol");
      if(!rail)return false;
      const item=el.getBoundingClientRect(), viewport=rail.getBoundingClientRect();
      const scrolling=getComputedStyle(rail).overflowY!=="visible";
      // An externally offset ring can be clipped on every side by a mobile
      // scroll container, even if DOM focus and the button itself are visible.
      const style=getComputedStyle(el);
      const margin=Math.max(0,parseFloat(style.outlineWidth)+parseFloat(style.outlineOffset));
      return item.top>=viewport.top-1 && item.bottom<=viewport.bottom+1 &&
             item.top>=0 && item.bottom<=innerHeight && (!scrolling ||
               (item.top-margin>=viewport.top-1 && item.bottom+margin<=viewport.bottom+1 &&
                item.left-margin>=viewport.left-1 && item.right+margin<=viewport.right+1));
    }""")

def oversized_focus_case(browser):
    ctx=browser.new_context(viewport={"width":320,"height":844},is_mobile=True,has_touch=True)
    try:
        p=ctx.new_page();p.goto(URL)
        expect(p.locator(".paper h2")).to_have_text("Start here")
        fixture=p.evaluate(r"""() => {
          let w=Gatherleaf.workspace("Long heading");
          w=Gatherleaf.apply(w,{type:"import",id:"ops",name:"Operations.md",level:2,
              raw:"## Overview {#first}\nRead this.\n\n## "+"W".repeat(270)+" {#long}\nRead the long section."});
          return JSON.stringify(Gatherleaf.apply(w,{type:"add",id:"ops",keys:["first","long"]}));
        }""")
        p.locator("#files").click()
        p.locator("#workspaceFile").set_input_files({"name":"long.json","mimeType":"application/json","buffer":fixture.encode()})
        p.get_by_role("button",name="Replace with selected file").click()
        expect(p.locator(".paper h2")).to_have_text("Overview")
        rows=p.locator('.rail [data-do="pick"]')
        rows.nth(0).focus();p.keyboard.press("Tab");expect(rows.nth(1)).to_be_focused()
        p.keyboard.press("Enter");expect(rows.nth(1)).to_be_focused()
        expect(p.locator(".paper h2")).to_have_text("W"*270)
        # An oversized button cannot fit entirely inside the rail. Its inset
        # vertical focus edges must nevertheless remain within the clipping
        # region and span a substantial visible part of the focused row.
        geometry=p.evaluate("""() => {
          const el=document.activeElement, rail=el.closest(".rail ol");
          const box=el.getBoundingClientRect(), clip=rail.getBoundingClientRect(), css=getComputedStyle(el);
          return {row:box.height,rail:clip.height,visible:Math.min(box.bottom,clip.bottom,innerHeight)-Math.max(box.top,clip.top,0),
                  inset:parseFloat(css.outlineOffset),width:parseFloat(css.outlineWidth),
                  left:box.left>=clip.left,right:box.right<=clip.right};
        }""")
        assert geometry["row"]>geometry["rail"] and geometry["visible"]>=geometry["rail"]*.8,geometry
        assert geometry["inset"]+geometry["width"]<=0 and geometry["left"] and geometry["right"],geometry
        p.screenshot(path=str(OUT/"05-oversized-mobile-focus.png"),full_page=False)
        p.keyboard.press("Shift+Tab");expect(rows.nth(0)).to_be_focused()
    finally:
        ctx.close()

def test(pw):
    opts={"headless":True}
    if os.getenv("CHROME_BIN"):opts["executable_path"]=os.environ["CHROME_BIN"]
    b=pw.chromium.launch(**opts); ctx=b.new_context(viewport={"width":1280,"height":850},accept_downloads=True)
    p=ctx.new_page();errors=[];net=[]
    p.on("pageerror",lambda error:errors.append(str(error)))
    p.on("request",lambda x:net.append(x.url) if x.url.startswith(("http:", "https:")) else None)
    p.goto(URL)
    expect(p.locator("#title")).to_have_text("First-week field guide")
    expect(p.locator(".reading")).to_contain_text("Pair with the person")
    p.screenshot(path=str(OUT/"01-assemble-desktop.png"),full_page=True)
    p.get_by_role("link",name="§ 3 · Before handoff").click()
    expect(p.locator(".paper h2")).to_have_text("Before handoff")
    p.get_by_role("button",name="Move up").click()
    expect(p.locator(".folio")).to_contain_text("02")
    p.locator("#reviewTab").click()
    expect(p.locator(".diff .remove")).to_contain_text("Send a short summary")
    p.screenshot(path=str(OUT/"02-review-desktop.png"),full_page=True)
    p.get_by_role("button",name="Accept source revision").click()
    expect(p.get_by_text("The accepted text matches the current source.")).to_be_visible()
    p.locator("#exportTab").click();expect(p.get_by_role("button",name="Download print HTML")).to_be_disabled()
    p.locator("#reviewTab").click();p.locator("#note-0").check()
    p.locator("#exportTab").click();expect(p.get_by_role("button",name="Download print HTML")).to_be_enabled()
    with p.expect_download() as d:p.get_by_role("button",name="Download print HTML").click()
    pagehtml=Path(d.value.path()).read_text()
    assert "incoming" not in pagehtml and "NOT A FINAL EDITION" not in pagehtml and "clean checkout" in pagehtml
    expect(p.frame_locator("#proof").get_by_role("heading",name="First-week field guide")).to_be_visible()
    with p.expect_download() as d:p.get_by_role("button",name="Save workspace").click()
    workspace=Path(d.value.path()).read_text(); assert json.loads(workspace)["outline"][1]["key"]=="checklist"
    p.reload();expect(p.locator(".rail ol li").nth(1)).to_contain_text("Before handoff")
    p.locator("#sourcesTab").click();p.locator("#filter").fill("inexistent");expect(p.locator("#sourceRows")).to_contain_text("No matching")
    p.locator("#filter").fill("");expect(p.locator("#sourceRows .itemline")).to_have_count(2)
    p.get_by_role("button",name="Import file").click()
    p.locator("#sourceFile").set_input_files({"name":"Café notes.md","mimeType":"text/plain","buffer":b"## Pilot {#pilot}\nTrack this handoff."})
    expect(p.locator("#sourceID")).to_have_value("cafe-notes")
    p.get_by_role("button",name="Import source",exact=True).click();expect(p.locator(".paper h2")).to_have_text("Café notes.md")
    p.get_by_role("button",name="Add to outline",exact=True).click();expect(p.get_by_role("button",name="In outline",exact=True)).to_be_disabled()
    p.get_by_role("button",name="Refresh from file").click();p.locator("#sourceFile").set_input_files({"name":"new.md","mimeType":"text/plain","buffer":b"## Moved {#moved}\nOld section is gone."})
    p.get_by_role("button",name="Review refreshed source").click();expect(p.get_by_role("dialog")).to_have_count(0)
    p.locator("#reviewTab").click();expect(p.locator(".paper")).to_contain_text("absent from the latest source")
    p.get_by_role("button",name="Pin accepted copy").click();expect(p.locator(".state.pinned")).to_be_visible()
    p.locator("#exportTab").click();expect(p.get_by_role("button",name="Download Markdown")).to_be_enabled()
    p.locator("#files").click();p.get_by_role("button",name="New edition").click()
    p.locator("#newTitle").fill("A"*160);p.get_by_role("button",name="Create new edition").click()
    expect(p.locator(".paper")).to_contain_text("Start with a source")
    for width in (320,390,760,768,1280):
        p.set_viewport_size({"width":width,"height":820})
        for tab in ("outline","sources","review","export"):
            p.locator("#"+tab+"Tab").click();assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),(width,tab)
    p.locator("#files").click()
    p.locator("#workspaceFile").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b'{"format":"future"}'})
    p.get_by_role("button",name="Replace with selected file").click();expect(p.locator("#dialogError")).to_contain_text("Not a Gatherleaf")
    p.locator("#workspaceFile").set_input_files({"name":"work.json","mimeType":"application/json","buffer":workspace.encode()})
    p.get_by_role("button",name="Replace with selected file").click();expect(p.locator("#title")).to_have_text("First-week field guide")
    p.set_viewport_size({"width":390,"height":844});p.screenshot(path=str(OUT/"03-assemble-mobile.png"),full_page=True)
    p.locator("#exportTab").click();expect(p.frame_locator("#proof").get_by_role("heading",name="First-week field guide")).to_be_visible()
    p.screenshot(path=str(OUT/"04-output-mobile.png"),full_page=True)
    for width in (320,390,760,768,1280):
        p.set_viewport_size({"width":width,"height":820})
        for tab in ("outline","sources","review","export"):
            p.locator("#"+tab+"Tab").click();assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),(width,tab)
    keypage=ctx.new_page();keypage.goto(URL);expect(keypage.locator("#title")).to_have_text("First-week field guide");keypage.keyboard.press("Tab");expect(keypage.locator(".skip")).to_be_focused()
    keypage.keyboard.press("Enter");expect(keypage.locator("#workspace")).to_be_focused();keypage.close()
    p2=ctx.new_page();p2.goto(URL);expect(p2.locator("#title")).to_have_text("First-week field guide")
    p.locator("#files").click();p.get_by_role("button",name="Rename edition").click();p.locator("#newTitle").fill("Saved from tab A");p.get_by_role("button",name="Save title").click();expect(p.locator("#title")).to_have_text("Saved from tab A")
    p2.locator("#files").click();p2.get_by_role("button",name="Rename edition").click();p2.locator("#newTitle").fill("Silent overwrite");p2.get_by_role("button",name="Save title").click();expect(p2.locator("#dialogError")).to_contain_text("Another tab")
    p2.reload();expect(p2.locator("#title")).to_have_text("Saved from tab A")
    assert not errors,errors;assert not net,net
    print("PASS: actual standalone file. 40 viewport/mode checks, navigation, reordering, import/refresh, conflict, review, final output, backup/restore, keyboard. Browser",b.version)
    ctx.close()
    for width,mobile in ((1280,False),(390,True)):
        keyboard_and_dialogs(b,width,mobile)
        long_rail_keyboard(b,width,mobile)
    oversized_focus_case(b)
    print("PASS: outline, source and duplicate review rows retain exact Enter/Space focus; forward/backward Tab, keyboard view changes, pointer behavior, scrollable rail, focus contrast, named dialogs and negative import (desktop + mobile viewport).")
    b.close()
if __name__=="__main__":
    with sync_playwright() as pw:test(pw)
