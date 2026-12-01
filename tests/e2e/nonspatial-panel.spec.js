// End-to-end tests for the whole-image chip panel against demo/image-classification.html.
// Every subtask there has active-class focus on, and Pred's first payload is not its top class.
import { test, expect } from "./fixtures";
import { wait_for_ulabel_init } from "../testing-utils/init_utils";

test.describe("Whole-image chip panel", () => {
    test("chips stay visible under focus and show the top class", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");

        const chips = await page.evaluate(() => {
            const chip = (id) => {
                const row = document.getElementById(`row__${id}`);
                return {
                    visible: row != null && row.offsetParent !== null,
                    class_name: row?.querySelector(".ns_chip_class").textContent,
                    score: row?.querySelector(".ns_chip_score").textContent,
                    color: document.getElementById(`icon__${id}`)?.style.backgroundColor,
                    defocused: row?.classList.contains("ns_defocused"),
                };
            };
            return { gt: chip("gt-1"), pred: chip("pred-1"), diff: chip("diff-1") };
        });
        expect(chips.gt).toMatchObject({ visible: true, class_name: "Yes", score: "" });
        expect(chips.pred).toMatchObject({ visible: true, class_name: "Yes", score: "0.94", color: "limegreen" });
        expect(chips.diff).toMatchObject({ visible: true, class_name: "Abstained", defocused: true });
    });

    test("set_class_color recolours the chips", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");

        const class_id = await page.evaluate(() => {
            const id = window.ulabel.subtasks.pred.annotations.access["pred-1"].classification_payloads
                .reduce((a, b) => (b.confidence > a.confidence ? b : a)).class_id;
            window.ulabel.set_class_color(id, "rgb(1, 2, 3)");
            return id;
        });
        expect(class_id).not.toBeUndefined();
        await expect(page.locator("#icon__pred-1")).toHaveCSS("background-color", "rgb(1, 2, 3)");
        await expect(page.locator("#icon__gt-1")).toHaveCSS("background-color", "rgb(1, 2, 3)");
    });

    test("read-only chips have no edit controls and the add button only shows on the current subtask", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");

        await expect(page.locator("#reclf__pred-1")).toHaveCount(0);
        await expect(page.locator("#delete__pred-1")).toHaveCount(0);
        await expect(page.locator("#fad_st__pred a.add-glob-button")).toBeHidden();
    });

    test("a single-answer subtask only offers + while it has no answer", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");
        const add_button = page.locator("#fad_st__gt a.add-glob-button");
        const gt_ids = () => page.evaluate(() => {
            const gt = window.ulabel.subtasks.gt.annotations;
            return gt.ordering.filter((id) => !gt.access[id].deprecated);
        });

        await expect(add_button).toBeHidden();
        await page.evaluate(() => window.ulabel.create_nonspatial_annotation());
        expect(await gt_ids()).toEqual(["gt-1"]);

        await page.locator("#delete__gt-1").click();
        await expect(add_button).toBeVisible();
        await add_button.click();
        await expect(add_button).toBeHidden();
        const ids = await gt_ids();
        expect(ids).toHaveLength(1);
        expect(ids[0]).not.toBe("gt-1");
        expect(await page.evaluate(() => window.ulabel.can_restore_annotation("gt-1"))).toBe(false);

        // Undoing the add frees the answer again
        await page.evaluate(() => window.ulabel.undo());
        await expect(add_button).toBeVisible();
        expect(await page.evaluate(() => window.ulabel.can_restore_annotation("gt-1"))).toBe(true);
    });

    test("hovering a chip lists the runner-up confidences", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");

        await page.locator("#row__pred-1").hover();
        const card = page.locator("div.ns_hover_card");
        await expect(card).toBeVisible();
        await expect(card).toContainText("No");
        await expect(card).toContainText("Hard");
    });

    test("nonspatial_notes: false hides note fields but keeps the note", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");

        await expect(page.locator("#note__gt-1")).toBeVisible();
        const result = await page.evaluate(() => {
            const u = window.ulabel;
            u.config.nonspatial_notes = false;
            for (const key of Object.keys(u.subtasks)) u.redraw_all_annotations_in_subtask(key);
            return {
                notes: document.querySelectorAll("textarea.nonspatial_note").length,
                chips: document.querySelectorAll("div.ns_chip").length,
                text: u.get_annotations("gt")[0].text_payload,
            };
        });
        expect(result).toEqual({ notes: 0, chips: 3, text: "Checked by a reviewer." });
    });

    test("typing in a note does not trigger keybinds", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");
        const dialogs = [];
        page.on("dialog", (dialog) => {
            dialogs.push(dialog.message());
            dialog.accept();
        });
        const snapshot = () => page.evaluate(() => {
            const u = window.ulabel;
            const subtask = u.get_current_subtask();
            return JSON.stringify({
                subtask: u.get_current_subtask_key(),
                mode: subtask.state.annotation_mode,
                brush: u.state.is_in_brush_mode,
                zoom: u.state.zoom_val,
                id_payload: subtask.state.id_payload,
                ids: subtask.annotations.ordering,
            });
        });

        const note = page.locator("#note__gt-1");
        await note.click();
        const before = await snapshot();
        await note.press("End");
        const typed = " quick brown fox jumps over the lazy dog 123 [] -+= SVLNEX";
        await page.keyboard.type(typed);
        expect(await snapshot()).toBe(before);
        expect(dialogs).toEqual([]);
        await expect(note).toHaveValue("Checked by a reviewer." + typed);

        // Escape leaves the note and saves it
        await page.keyboard.press("Escape");
        await expect(note).not.toBeFocused();
        const saved = await page.evaluate(() => window.ulabel.subtasks.gt.annotations.access["gt-1"].text_payload);
        expect(saved).toBe("Checked by a reviewer." + typed);
    });

    test("a note can't be edited while another subtask has an annotation in progress", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.evaluate(() => {
            window.ulabel.set_subtask("pred");
            window.ulabel.get_current_subtask().state.is_in_progress = true;
        });

        const note = page.locator("#note__gt-1");
        await note.click();
        await expect(note).not.toBeFocused();

        const result = await page.evaluate(() => {
            const note_element = document.getElementById("note__gt-1");
            note_element.value = "changed";
            note_element.dispatchEvent(new Event("change", { bubbles: true }));
            return {
                subtask: window.ulabel.get_current_subtask_key(),
                text: window.ulabel.subtasks.gt.annotations.access["gt-1"].text_payload,
            };
        });
        expect(result).toEqual({ subtask: "pred", text: "Checked by a reviewer." });
        expect(errors).toEqual([]);
    });

    test("current subtask only shows just the current subtask's group and is remembered", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");
        const visible_groups = () => page.evaluate(() => [...document.querySelectorAll("div.nonspatial_group")]
            .filter((group) => group.offsetParent !== null)
            .map((group) => group.dataset.subtask));

        expect(await visible_groups()).toEqual(["gt", "pred", "diff"]);
        await page.locator("input.ns_current_only_toggle").check();
        expect(await visible_groups()).toEqual(["gt"]);

        await page.evaluate(() => window.ulabel.set_subtask("pred"));
        expect(await visible_groups()).toEqual(["pred"]);

        await page.reload();
        await wait_for_ulabel_init(page, "/image-classification.html");
        await expect(page.locator("input.ns_current_only_toggle")).toBeChecked();
        expect(await visible_groups()).toEqual(["gt"]);

        await page.locator("input.ns_current_only_toggle").uncheck();
        expect(await visible_groups()).toEqual(["gt", "pred", "diff"]);
    });

    test("the panel collapses and remembers it", async ({ page }) => {
        await wait_for_ulabel_init(page, "/image-classification.html");

        await page.locator("a.ns_panel_toggle").click();
        await expect(page.locator("div.ns_panel_body")).toBeHidden();
        await page.reload();
        await wait_for_ulabel_init(page, "/image-classification.html");
        await expect(page.locator("div.ns_panel_body")).toBeHidden();
    });
});
