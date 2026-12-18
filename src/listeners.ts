/**
 * ULabel listener utilities.
 *
 * These primarily use JQuery, within the namespace "ulabel".
 * Selectors and `.on` calls are intentionally kept in `create_ulabel_listeners`.
 * Long handlers are broken out into separate functions.
 */

import type { ULabel } from "../index";
import { NightModeCookie } from "./cookies";
import { DELETE_MODES, NONSPATIAL_MODES } from "./annotation";
import { set_local_storage_item } from "./utilities";
import { show_nonspatial_hover_card, hide_nonspatial_hover_card } from "./nonspatial";
import { AnnotationResizeItem, SMALL_ANNOTATION_SIZE, LARGE_ANNOTATION_SIZE, INCREMENT_ANNOTATION_SIZE } from "./toolbox";

const ULABEL_NAMESPACE = ".ulabel";

/**
 * Make a non-spatial chip's subtask current, so the class pie, delete, notes
 * and context menu act on it. Returns the chip's annotation id, or null when
 * the switch isn't possible mid-annotation.
 */
function enter_chip_subtask(ulabel: ULabel, element: Element): string | null {
    const row = $(element).closest("div.ns_chip");
    const subtask_key = row.attr("data-subtask");
    const row_id = row.attr("id");
    if (subtask_key === undefined || row_id === undefined) return null;
    if (subtask_key !== ulabel.get_current_subtask_key()) {
        if (ulabel.get_current_subtask().state.is_in_progress) return null;
        ulabel.set_subtask(subtask_key);
    }
    return row_id.substring("row__".length);
}

/** Whether a keyboard/clipboard event originates from a text field, where the browser should keep its default behavior. */
function is_text_input_target(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;
    if (element == null) return false;
    return element.tagName === "INPUT" || element.tagName === "TEXTAREA" || element.isContentEditable === true;
}

/**
 * Native clipboard shortcuts: copy/cut the selection (or else the hovered
 * annotation), paste into the current subtask. Only intercepts the event when
 * there is something to act on.
 */
function handle_clipboard_event(
    clipboard_event: JQuery.TriggeredEvent,
    ulabel: ULabel,
    kind: "copy" | "cut" | "paste",
) {
    if (is_text_input_target(clipboard_event.target) || ulabel.state.is_editing_keybind) return;
    if (ulabel.get_current_subtask()["state"]["is_in_progress"]) return;
    if (kind !== "copy" && ulabel.is_subtask_edit_locked()) return;
    const clipboard_data = (clipboard_event.originalEvent as ClipboardEvent | undefined)?.clipboardData ?? null;

    if (kind === "paste") {
        let envelope = null;
        const text = clipboard_data?.getData("text/plain");
        if (text) {
            try {
                const parsed = JSON.parse(text);
                if (parsed?.ulabel_annotation === 1 || parsed?.ulabel_annotation === 2) envelope = parsed;
            } catch {
                // Not our payload; fall back to the in-memory clipboard
            }
        }
        if (envelope === null && ulabel.state.clipboard === null) return;
        clipboard_event.preventDefault();
        ulabel.paste_annotation_from_clipboard(envelope);
        return;
    }

    const envelope = ulabel.copy_annotation_to_clipboard(null, kind === "cut");
    if (envelope === null) return;
    clipboard_event.preventDefault();
    clipboard_data?.setData("text/plain", JSON.stringify(envelope));
}

/**
 * Check if a keyboard event matches a keybind (supports chords like "ctrl+s")
 */
function event_matches_keybind(
    keyEvent: JQuery.KeyDownEvent | JQuery.KeyPressEvent,
    keybind: string,
): boolean {
    if (!keybind || typeof keybind !== "string") {
        return false;
    }

    // Check if this is a chord (contains '+')
    if (keybind.includes("+")) {
        const parts = keybind.toLowerCase().split("+");
        const modifiers = new Set(parts.slice(0, -1));
        const key = parts[parts.length - 1];

        // Check modifiers
        const has_ctrl = (keyEvent.ctrlKey || keyEvent.metaKey) === modifiers.has("ctrl");
        const has_alt = keyEvent.altKey === modifiers.has("alt");
        const has_shift = keyEvent.shiftKey === modifiers.has("shift");

        // Normalize event key
        let event_key = keyEvent.key.toLowerCase();
        if (event_key === " ") {
            event_key = "space";
        }

        return has_ctrl && has_alt && has_shift && event_key === key;
    }

    // Simple key match (no modifiers allowed for simple keys)
    const no_modifiers = !keyEvent.ctrlKey && !keyEvent.metaKey && !keyEvent.altKey && !keyEvent.shiftKey;
    return no_modifiers && (keyEvent.key === keybind || keyEvent.key.toLowerCase() === keybind.toLowerCase());
}

/**
 * Handle keypress events.
 *
 * @param keypress_event Key event to handle
 * @param ulabel ULabel instance
 */
function handle_keypress_event(
    keypress_event: JQuery.KeyPressEvent,
    ulabel: ULabel,
) {
    // Don't handle keypresses if editing a keybind
    if (ulabel.state.is_editing_keybind) {
        return;
    }

    const current_subtask = ulabel.get_current_subtask();
    const is_read_only = ulabel.is_subtask_edit_locked();

    // Create a point annotation at the mouse's current location
    if (event_matches_keybind(keypress_event, ulabel.config.create_point_annotation_keybind)) {
        if (is_read_only) return;
        // Only allow keypress to create point annotations
        if (current_subtask.state.annotation_mode === "point") {
            // Create an annotation based on the last mouse position
            ulabel.create_point_annotation_at_mouse_location();
        }
        return;
    }

    // Create a bbox annotation around the initial_crop,
    // or the whole image if inital_crop does not exist
    if (event_matches_keybind(keypress_event, ulabel.config.create_bbox_on_initial_crop_keybind)) {
        if (is_read_only) return;
        if (current_subtask.state.annotation_mode === "bbox") {
            // Default to an annotation with size of image
            // Create the coordinates for the bbox's spatial payload
            let bbox_top_left: [number, number] = [0, 0];
            let bbox_bottom_right: [number, number] = [
                ulabel.config.image_width!,
                ulabel.config.image_height!,
            ];

            // If an initial crop exists, use that instead
            // TODO (joshua-dean): can't this just be "if (ulabel.config.initial_crop)"?
            if (ulabel.config.initial_crop !== null && ulabel.config.initial_crop !== undefined) {
                // Convenience
                const initial_crop = ulabel.config.initial_crop;

                // Create the coordinates for the bbox's spatial payload
                bbox_top_left = [initial_crop.left, initial_crop.top];
                bbox_bottom_right = [initial_crop.left + initial_crop.width, initial_crop.top + initial_crop.height];
            }

            // Create the annotation
            ulabel.create_annotation(
                current_subtask.state.annotation_mode,
                [bbox_top_left, bbox_bottom_right],
            );
        }
        return;
    }

    // Change to brush mode (for now, polygon only)
    if (event_matches_keybind(keypress_event, ulabel.config.toggle_brush_mode_keybind)) {
        if (is_read_only) return;
        ulabel.toggle_brush_mode(ulabel.state["last_move"]);
        return;
    }

    // Change to erase mode (will also set the is_in_brush_mode state)
    if (event_matches_keybind(keypress_event, ulabel.config.toggle_erase_mode_keybind)) {
        if (is_read_only) return;
        ulabel.toggle_erase_mode(ulabel.state["last_move"]);
        return;
    }

    // Increase brush size by 10%
    if (event_matches_keybind(keypress_event, ulabel.config.increase_brush_size_keybind)) {
        ulabel.change_brush_size(1.1);
        return;
    }

    // Decrease brush size by 10%
    if (event_matches_keybind(keypress_event, ulabel.config.decrease_brush_size_keybind)) {
        ulabel.change_brush_size(1 / 1.1);
        return;
    }

    // Set the brush overlap mode (bitmask). Persisted globally.
    if (event_matches_keybind(keypress_event, ulabel.config.set_brush_overlap_none_keybind)) {
        ulabel.set_brush_overlap_mode("none");
        return;
    }
    if (event_matches_keybind(keypress_event, ulabel.config.set_brush_overlap_exclude_keybind)) {
        ulabel.set_brush_overlap_mode("exclude");
        return;
    }
    if (event_matches_keybind(keypress_event, ulabel.config.set_brush_overlap_overwrite_keybind)) {
        ulabel.set_brush_overlap_mode("overwrite");
        return;
    }

    // Reset zoom to initial crop
    if (event_matches_keybind(keypress_event, ulabel.config.reset_zoom_keybind)) {
        ulabel.show_initial_crop();
        return;
    }

    // Show full image
    if (event_matches_keybind(keypress_event, ulabel.config.show_full_image_keybind)) {
        ulabel.show_whole_image();
        return;
    }

    // Toggle class focus (focus follows the active class) on the current subtask
    if (event_matches_keybind(keypress_event, ulabel.config.toggle_class_focus_keybind)) {
        const st_key = ulabel.get_current_subtask_key();
        ulabel.set_focus_active_class(st_key, !ulabel.subtasks[st_key].focus_active_class);
        return;
    }

    // Toggle edit focus (only created/modified annotations) on the current subtask
    if (event_matches_keybind(keypress_event, ulabel.config.toggle_edit_focus_keybind)) {
        const st_key = ulabel.get_current_subtask_key();
        ulabel.set_focus_edited(st_key, !ulabel.subtasks[st_key].focus_edited);
        return;
    }

    // Toggle deprecated focus (Show Deprecated) on the current subtask
    if (event_matches_keybind(keypress_event, ulabel.config.toggle_deprecated_focus_keybind)) {
        const st_key = ulabel.get_current_subtask_key();
        ulabel.set_focus_deprecated(st_key, !ulabel.subtasks[st_key].focus_deprecated);
        return;
    }

    // Check for class keybinds
    if (!DELETE_MODES.includes(current_subtask.state.annotation_mode)) {
        for (let i = 0; i < current_subtask.class_defs.length; i++) {
            const class_def = current_subtask.class_defs[i];
            if (class_def.keybind !== null && event_matches_keybind(keypress_event, class_def.keybind!)) {
                const st_key = ulabel.get_current_subtask_key();
                const class_button = $(`#tb-id-app--${st_key} a.tbid-opt`).eq(i);
                if (class_button.hasClass("sel")) {
                    // Reclassifying the active annotation is an edit; the
                    // selection branch below is not, so it stays available
                    if (is_read_only) return;
                    // If the class button is already selected,
                    // check if there is an active annotation, and if so, get it
                    let target_id = null;
                    if (current_subtask.state.active_id !== null) {
                        target_id = current_subtask.state.active_id;
                    } else if (current_subtask.state.move_candidate !== null) {
                        target_id = current_subtask.state.move_candidate["annid"];
                    }
                    // Update the class of the active annotation
                    if (target_id !== null) {
                        // Set the annotation's class to the selected class
                        ulabel.handle_id_dialog_click(
                            ulabel.state["last_move"],
                            target_id,
                            ulabel.get_active_class_id_idx(),
                        );
                    }
                } else {
                    // Select the class if not already selected
                    ulabel.set_active_class(class_def.id);
                }
                return;
            }
        }
    }
}

/**
 * Handle a click on a soft ID toolbox button. Thin wrapper: the selection
 * logic lives in `set_active_class`, of which this click is one caller.
 *
 * @param click_event Click event
 * @param ulabel ULabel instance
 */
function handle_soft_id_toolbox_button_click(
    click_event: JQuery.ClickEvent,
    ulabel: ULabel,
) {
    const tgt_jq = $(click_event.currentTarget);
    // The selected button has no href; clicking it is a no-op
    if (tgt_jq.attr("href") !== "#") return;
    const idarr = tgt_jq.attr("id")!.split("_");
    ulabel.set_active_class(parseInt(idarr[idarr.length - 1]));
}

/**
 * Handler for ULabel keydown events.
 *
 * @param keydown_event Event to handle
 * @param ulabel ULabel instance
 * @returns Whether the event was handled
 */
function handle_keydown_event(
    keydown_event: JQuery.KeyDownEvent,
    ulabel: ULabel,
): boolean {
    // Don't handle keydown events if editing a keybind
    if (ulabel.state.is_editing_keybind) {
        return false;
    }

    const shift = keydown_event.shiftKey;
    const ctrl = keydown_event.ctrlKey || keydown_event.metaKey;
    const key_is_z = (
        keydown_event.key === "z" ||
        keydown_event.key === "Z" ||
        keydown_event.code === "KeyZ"
    );

    if (ctrl && key_is_z) {
        keydown_event.preventDefault();
        if (shift) {
            ulabel.redo();
        } else {
            ulabel.undo();
        }
        return false;
    }

    if (ctrl && !shift && !keydown_event.altKey && keydown_event.key.toLowerCase() === "a" && !is_text_input_target(keydown_event.target)) {
        keydown_event.preventDefault();
        ulabel.select_all_annotations();
        return false;
    }

    const current_subtask = ulabel.get_current_subtask();

    // Handle Escape key
    if (keydown_event.key.toLowerCase() === "escape") {
        if (ulabel.cancel_select_box()) {
            return false;
        }
        if (ulabel.is_context_menu_open()) {
            ulabel.hide_context_menu();
        } else if (current_subtask.state.idd_visible) {
            // A clicked-open id dialog has no other dismissal
            ulabel.hide_id_dialog();
        } else if (current_subtask.state.selected_ids.size > 0 && !current_subtask.state.is_in_progress) {
            ulabel.clear_selection();
        } else if (current_subtask.state.isolated_annids != null) {
            ulabel.isolate_annotation(null);
        } else if (current_subtask.state.is_in_erase_mode) {
            // If in erase or brush mode, cancel the brush
            ulabel.toggle_erase_mode();
        } else if (current_subtask.state.is_in_brush_mode) {
            ulabel.toggle_brush_mode();
        } else if (current_subtask.state.starting_complex_polygon) {
            // If starting a complex polygon, undo
            ulabel.undo();
        } else if (current_subtask.state.is_in_progress) {
            // If in the middle of drawing an annotation, cancel the annotation
            ulabel.cancel_annotation();
        }
        return false;
    }

    // Handle fly to next annotation
    if (event_matches_keybind(keydown_event, ulabel.config.fly_to_next_annotation_keybind)) {
        keydown_event.preventDefault();
        ulabel.fly_to_next_annotation(1, ulabel.config.fly_to_max_zoom);
        return false;
    }

    // Handle fly to previous annotation
    if (event_matches_keybind(keydown_event, ulabel.config.fly_to_previous_annotation_keybind)) {
        keydown_event.preventDefault();
        ulabel.fly_to_next_annotation(-1, ulabel.config.fly_to_max_zoom);
        return false;
    }

    // Handle annotation resizing keybinds

    if (event_matches_keybind(keydown_event, ulabel.config.annotation_vanish_all_keybind)) {
        keydown_event.preventDefault();
        // Toggle global vanish flag
        ulabel.state.all_subtasks_vanished = !ulabel.state.all_subtasks_vanished;

        // For each subtask, toggle vanished state if needed
        for (const subtask_key in ulabel.subtasks) {
            if (ulabel.subtasks[subtask_key].state.is_vanished !== ulabel.state.all_subtasks_vanished) {
                AnnotationResizeItem.toggle_subtask_vanished(ulabel, subtask_key);
            }
        }
        return false;
    }

    if (event_matches_keybind(keydown_event, ulabel.config.annotation_vanish_keybind)) {
        keydown_event.preventDefault();
        AnnotationResizeItem.toggle_subtask_vanished(ulabel, ulabel.get_current_subtask_key());
        return false;
    }

    if (event_matches_keybind(keydown_event, ulabel.config.annotation_size_small_keybind)) {
        keydown_event.preventDefault();
        AnnotationResizeItem.update_annotation_size(ulabel, ulabel.get_current_subtask_key(), SMALL_ANNOTATION_SIZE);
        return false;
    }

    if (event_matches_keybind(keydown_event, ulabel.config.annotation_size_large_keybind)) {
        keydown_event.preventDefault();
        AnnotationResizeItem.update_annotation_size(ulabel, ulabel.get_current_subtask_key(), LARGE_ANNOTATION_SIZE);
        return false;
    }

    if (event_matches_keybind(keydown_event, ulabel.config.annotation_size_minus_keybind)) {
        keydown_event.preventDefault();
        AnnotationResizeItem.update_annotation_size(ulabel, ulabel.get_current_subtask_key(), -INCREMENT_ANNOTATION_SIZE, true);
        return false;
    }

    if (event_matches_keybind(keydown_event, ulabel.config.annotation_size_plus_keybind)) {
        keydown_event.preventDefault();
        AnnotationResizeItem.update_annotation_size(ulabel, ulabel.get_current_subtask_key(), INCREMENT_ANNOTATION_SIZE, true);
        return false;
    }

    return false;
}

/**
 * Create listeners for a ULabel instance.
 * Inline handlers must be arrow functions.
 * Consider breaking out long handlers.
 *
 * @param ulabel ULabel instance
 */
export function create_ulabel_listeners(
    ulabel: ULabel,
) {
    // ================= Mouse Events in the ID Dialog =================
    const id_dialog = $(".id_dialog");
    id_dialog.on(
        "mousemove" + ULABEL_NAMESPACE,
        (mouse_event) => {
            ulabel.handle_id_dialog_hover(mouse_event);
        },
    );

    // ================= Mouse Events in the Annotation Container =================
    const annbox = $("#" + ulabel.config["annbox_id"]);

    // Detect and record mousedown
    annbox.on(
        "mousedown" + ULABEL_NAMESPACE,
        (click_event) => ulabel.handle_mouse_down(click_event),
    );

    // Prevent default for auxclick
    $(document).on(
        "auxclick" + ULABEL_NAMESPACE,
        (mouse_event) => ulabel.handle_aux_click(mouse_event),
    );

    // Detect and record mouseup
    $(document).on(
        "mouseup" + ULABEL_NAMESPACE,
        (mouseup_event) => ulabel.handle_mouse_up(mouseup_event),
    );

    $(window).on(
        "click" + ULABEL_NAMESPACE,
        (click_event) => {
            if (click_event.shiftKey) {
                click_event.preventDefault();
            }
        },
    );

    // Mouse movement has meaning in certain cases
    annbox.on(
        "mousemove" + ULABEL_NAMESPACE,
        (move_event) => ulabel.handle_mouse_move(move_event),
    );

    // Right-click opens the context menu for the hovered annotation. While an
    // annotation is in progress button 2 belongs to the draw (mouseup finishes
    // a polyline), so no menu then. On Windows contextmenu fires after that
    // mouseup has cleared active_id, hence the flag from the mousedown.
    annbox.on(
        "contextmenu" + ULABEL_NAMESPACE,
        (context_event) => {
            context_event.preventDefault();
            const right_press_in_annotation = ulabel.state.right_press_in_annotation;
            ulabel.state.right_press_in_annotation = false;
            const state = ulabel.get_current_subtask()["state"];
            if (right_press_in_annotation || state["active_id"] != null || state["idd_visible"]) return;
            // The mousedown just before this dismissed any open menu (and its
            // hover), so re-resolve the candidate under the cursor. The menu
            // target is highlighted even right after a selection click.
            ulabel.state.hover_suppressed_at = null;
            ulabel.suggest_edits(context_event);
            const edit_candidate = state["edit_candidate"];
            if (edit_candidate != null) {
                // The menu on an unselected annotation acts on it alone
                if (!state.selected_ids.has(edit_candidate.annid)) ulabel.clear_selection();
                ulabel.show_context_menu(edit_candidate.annid, context_event.clientX!, context_event.clientY!);
            }
        },
    );

    // A mousedown anywhere outside the menu dismisses it (the menu stops its own)
    $(document).on(
        "mousedown" + ULABEL_NAMESPACE,
        () => ulabel.hide_context_menu(),
    );

    // ================= Uncategorized =================

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- jQuery overloads don't support namespaced event strings
    ($(document) as any).on(
        "keypress" + ULABEL_NAMESPACE,
        (keypress_event: JQuery.KeyPressEvent) => {
            handle_keypress_event(keypress_event, ulabel);
        },
    );

    // This listener does not use jquery because it requires being able to prevent default
    // There are maybe some hacky ways to do this with jquery
    // https://stackoverflow.com/questions/60357083/does-not-use-passive-listeners-to-improve-scrolling-performance-lighthouse-repo
    // Detection ctrl+scroll
    document.getElementById(
        ulabel.config["annbox_id"],
    )!.addEventListener(
        "wheel",
        (wheel_event) => ulabel.handle_wheel(wheel_event),
    );

    // Create a resize observer to reposition dialogs
    const dialog_resize_observer = new ResizeObserver(
        () => ulabel.reposition_dialogs(),
    );

    // Observe the changes on the imwrap_id element
    dialog_resize_observer.observe(
        document.getElementById(ulabel.config["imwrap_id"])!,
    );

    // Store a reference
    ulabel.resize_observers.push(dialog_resize_observer);

    // Create a resize observer to handle toolbox overflow
    const tb_overflow_resize_observer = new ResizeObserver(
        () => ulabel.handle_toolbox_overflow(),
    );

    // Observe the changes on the ulabel container
    tb_overflow_resize_observer.observe(
        document.getElementById(ulabel.config["container_id"])!,
    );

    // Store a reference
    ulabel.resize_observers.push(tb_overflow_resize_observer);

    // Re-clamp zoom to `min_zoom_fit_ratio` when the annbox resizes. `set_zoom_val`
    // computes the floor from live viewport dimensions, so we just reapply the
    // current value; if it lands above the new floor nothing changes.
    const min_zoom_resize_observer = new ResizeObserver(() => {
        if (!ulabel.is_init) return;
        if (!(ulabel.config["min_zoom_fit_ratio"] > 0)) return;
        const current = ulabel.state["zoom_val"];
        ulabel.set_zoom_val(current);
        if (ulabel.state["zoom_val"] !== current) {
            ulabel.rezoom();
        }
    });
    min_zoom_resize_observer.observe(
        document.getElementById(ulabel.config["annbox_id"])!,
    );
    ulabel.resize_observers.push(min_zoom_resize_observer);

    // create_soft_id_toolbox_button_listener(ulabel);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- jQuery overloads don't support namespaced event strings
    ($(document) as any).on(
        "click" + ULABEL_NAMESPACE,
        `#${ulabel.config["toolbox_id"]} a.tbid-opt`,
        (click_event: JQuery.ClickEvent) => {
            handle_soft_id_toolbox_button_click(click_event, ulabel);
        },
    );

    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "a.tb-st-switch[href]",
        (click_event) => {
            const switch_to = $(click_event.target).attr("id")!.split("--")[1];

            // Ignore if in the middle of annotation
            if (ulabel.get_current_subtask()["state"]["is_in_progress"]) return;

            ulabel.set_subtask(switch_to);
        },
    );

    // Keybind to switch active subtask
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- jQuery overloads don't support namespaced event strings
    ($(document) as any).on(
        "keypress" + ULABEL_NAMESPACE,
        (keypress_event: JQuery.KeyPressEvent) => {
            // Ignore if in the middle of annotation
            if (ulabel.get_current_subtask()["state"]["is_in_progress"]) return;

            // Check for the right keypress
            if (event_matches_keybind(keypress_event, ulabel.config.switch_subtask_keybind)) {
                ulabel.switch_to_next_subtask();
            }
        },
    );

    $(document).on(
        "input" + ULABEL_NAMESPACE,
        "input.frame_input",
        () => ulabel.update_frame(),
    );

    $(document).on(
        "input" + ULABEL_NAMESPACE,
        "span.tb-st-range input",
        () => ulabel.readjust_subtask_opacities(),
    );

    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "div.nonspatial_group a.add-glob-button",
        (click_event) => {
            click_event.preventDefault();
            if (ulabel.is_subtask_edit_locked()) return;
            ulabel.create_nonspatial_annotation();
        },
    );

    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "div.deprecated-focus-banner a.deprecated-focus-exit",
        () => ulabel.set_focus_deprecated(ulabel.get_current_subtask_key(), false),
    );

    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "div.nonspatial_panel a.ns_panel_toggle",
        (click_event) => {
            click_event.preventDefault();
            const panel = $(click_event.currentTarget).closest("div.nonspatial_panel");
            ulabel.set_nonspatial_panel_collapsed(!panel.hasClass("ns_collapsed"));
        },
    );

    $(document).on(
        "change" + ULABEL_NAMESPACE,
        "div.nonspatial_panel input.ns_current_only_toggle",
        (change_event) => {
            ulabel.set_nonspatial_panel_current_subtask_only((change_event.target as HTMLInputElement).checked);
        },
    );

    $(document).on(
        "focus" + ULABEL_NAMESPACE,
        "textarea.nonspatial_note",
        (focus_event) => {
            if ((focus_event.target as HTMLTextAreaElement).readOnly) return;
            // Can't switch to the chip's subtask mid-annotation, so don't allow editing its note
            if (enter_chip_subtask(ulabel, focus_event.target) === null) focus_event.target.blur();
        },
    );

    // Typing in a note must not reach the keybind handlers on document/window
    $("#" + ulabel.config.container_id).on(
        "keydown" + ULABEL_NAMESPACE + " keypress" + ULABEL_NAMESPACE + " keyup" + ULABEL_NAMESPACE,
        "textarea.nonspatial_note",
        (key_event) => {
            key_event.stopPropagation();
            if (key_event.type === "keydown" && key_event.key === "Escape") key_event.target.blur();
        },
    );

    $(document).on(
        "change" + ULABEL_NAMESPACE,
        "textarea.nonspatial_note",
        (change_event) => {
            const annotation_id = enter_chip_subtask(ulabel, change_event.target);
            if (annotation_id === null || ulabel.is_subtask_edit_locked()) return;
            ulabel.edit_text_payload(annotation_id, change_event.target.value);
        },
    );

    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "div.ns_chip a.fad_button.delete",
        (click_event) => {
            click_event.preventDefault();
            const annotation_id = enter_chip_subtask(ulabel, click_event.target);
            if (annotation_id === null || ulabel.is_subtask_edit_locked()) return;
            hide_nonspatial_hover_card(ulabel);
            ulabel.delete_annotation(annotation_id);
        },
    );

    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "div.ns_chip a.fad_button.reclf",
        (click_event) => {
            click_event.preventDefault();
            const annotation_id = enter_chip_subtask(ulabel, click_event.target);
            if (annotation_id === null || ulabel.is_subtask_edit_locked()) return;
            ulabel.show_id_dialog(click_event.pageX!, click_event.pageY!, annotation_id, true);
        },
    );

    $(document).on(
        "contextmenu" + ULABEL_NAMESPACE,
        "div.fad_annotation_rows div.ns_chip",
        (context_event) => {
            context_event.preventDefault();
            if (ulabel.get_current_subtask().state.active_id != null) return;
            const annotation_id = enter_chip_subtask(ulabel, context_event.currentTarget);
            if (annotation_id === null) return;
            hide_nonspatial_hover_card(ulabel);
            ulabel.show_context_menu(annotation_id, context_event.clientX!, context_event.clientY!);
        },
    );

    $(document).on(
        "mouseenter" + ULABEL_NAMESPACE,
        "div.fad_annotation_rows div.ns_chip",
        (mouse_event) => {
            const row = $(mouse_event.currentTarget);
            const subtask_key = row.attr("data-subtask")!;
            const annotation_id = row.attr("id")!.substring("row__".length);
            if (!ulabel.is_context_menu_open()) show_nonspatial_hover_card(ulabel, annotation_id, subtask_key);
            // Only the current subtask tracks an edit candidate
            if (subtask_key === ulabel.get_current_subtask_key()) ulabel.suggest_edits(null, annotation_id);
        },
    );

    $(document).on(
        "mouseleave" + ULABEL_NAMESPACE,
        "div.fad_annotation_rows div.ns_chip",
        () => {
            hide_nonspatial_hover_card(ulabel);
            // A clicked-open id dialog is its own interaction; don't yank it away
            if (ulabel.get_current_subtask()["state"]["idd_visible"]) {
                return;
            }
            ulabel.suggest_edits(null);
        },
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- jQuery overloads don't support namespaced event strings
    ($(document) as any).on(
        "keypress" + ULABEL_NAMESPACE,
        (keypress_event: JQuery.KeyPressEvent) => {
            // Check the key pressed against the delete annotation keybind in the config
            if (event_matches_keybind(keypress_event, ulabel.config.delete_annotation_keybind)) {
                if (ulabel.is_subtask_edit_locked()) return;
                const current_subtask = ulabel.get_current_subtask();
                // The selection goes first
                if (!current_subtask.state.is_in_progress && ulabel.delete_selected_annotations()) return;
                // Check the edit_candidate to make sure its not null and isn't nonspatial
                const edit_cand = current_subtask.state.edit_candidate;
                if (
                    edit_cand !== null &&
                    !NONSPATIAL_MODES.includes(edit_cand.spatial_type) &&
                    // Deprecated annotations are hoverable under deprecated focus but not deletable
                    !current_subtask.annotations.access[edit_cand.annid]?.deprecated
                ) {
                    ulabel.delete_annotation(edit_cand.annid);
                }
            }
            // Check the key pressed against the delete vertex keybind in the config
            if (event_matches_keybind(keypress_event, ulabel.config.delete_vertex_keybind)) {
                if (ulabel.is_subtask_edit_locked()) return;
                const current_subtask = ulabel.get_current_subtask();
                const edit_cand = current_subtask.state.edit_candidate;

                // Only delete if we have an edit candidate that is an actual vertex (not a segment point)
                if (edit_cand !== null && edit_cand.is_vertex === true) {
                    ulabel.delete_vertex(edit_cand.annid, edit_cand.access);
                }
            }
        },
    );

    // ULabel's anchors are buttons; don't let a click navigate to "#" (which
    // scrolls the host page and rewrites its hash)
    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "#" + ulabel.config["container_id"] + " a[href=\"#\"]",
        (click_event) => {
            click_event.preventDefault();
        },
    );

    // Listener for id_dialog click interactions
    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "#" + ulabel.config["container_id"] + " a.id-dialog-clickable-indicator",
        (click_event) => {
            ulabel.handle_id_dialog_click(click_event);
        },
    );

    $(document).on(
        "mouseleave" + ULABEL_NAMESPACE,
        "#" + ulabel.config["annbox_id"],
        () => {
            // The suggestion dialogs live inside the annbox, so moving onto one
            // of them doesn't count as leaving.
            if (ulabel.drag_state["active_key"] !== null) return;
            const state = ulabel.get_current_subtask()["state"];
            // A clicked-open id dialog or context menu is its own interaction; don't yank it away
            if (state["idd_visible"] || ulabel.is_context_menu_open()) return;
            ulabel.hide_and_clear_action_candidates();
        },
    );

    // Button to toggle night mode
    $(document).on(
        "click" + ULABEL_NAMESPACE,
        "#" + ulabel.config["toolbox_id"] + " a.night-button",
        () => {
            const root_container = $("#" + ulabel.config["container_id"]);
            if (root_container.hasClass("ulabel-night")) {
                root_container.removeClass("ulabel-night");
                NightModeCookie.destroy_cookie();
            } else {
                root_container.addClass("ulabel-night");
                NightModeCookie.set_cookie();
            }
        },
    );

    // Button to collapse/expand toolbox
    $(document).on(
        "click" + ULABEL_NAMESPACE,
        ".toolbox-collapse-btn",
        (e) => {
            const toolbox = $("#" + ulabel.config["toolbox_id"]);
            const container = $(".full_ulabel_container_");
            const btn = $(e.currentTarget);

            if (toolbox.hasClass("collapsed")) {
                toolbox.removeClass("collapsed");
                container.removeClass("toolbox-collapsed");
                btn.text("▶");
                btn.attr("title", "Collapse toolbox");
                set_local_storage_item("ulabel_toolbox_collapsed", "false");
            } else {
                toolbox.addClass("collapsed");
                container.addClass("toolbox-collapsed");
                btn.text("◀");
                btn.attr("title", "Expand toolbox");
                set_local_storage_item("ulabel_toolbox_collapsed", "true");
            }
        },
    );

    // Keyboard only events
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- jQuery overloads don't support namespaced event strings
    ($(document) as any).on(
        "keydown" + ULABEL_NAMESPACE,
        (keydown_event: JQuery.KeyDownEvent) => {
            handle_keydown_event(keydown_event, ulabel);
        },
    );

    // Copy / cut the hovered annotation, paste into the current subtask
    for (const kind of ["copy", "cut", "paste"] as const) {
        $(document).on(
            kind + ULABEL_NAMESPACE,
            (clipboard_event) => handle_clipboard_event(clipboard_event, ulabel, kind),
        );
    }

    $(window).on(
        "beforeunload" + ULABEL_NAMESPACE,
        () => {
            if (ulabel.state["edited"]) {
                // Return of anything other than `undefined`
                // will trigger the browser's confirmation dialog
                // Custom messages are not supported
                return 1;
            }
        },
    );
}

/**
 * Remove listeners from a ULabel instance.
 *
 * @param ulabel ULabel instance.
 */
export function remove_ulabel_listeners(
    ulabel: ULabel,
) {
    // Remove jquery event listeners with the ulabel namespace
    $(document).off(ULABEL_NAMESPACE);
    $(window).off(ULABEL_NAMESPACE);
    $("#" + ulabel.config.container_id).off(ULABEL_NAMESPACE);
    $(".id_dialog").off(ULABEL_NAMESPACE);

    // Go through each resize observer and disconnect them
    if (ulabel.resize_observers != null) {
        ulabel.resize_observers.forEach((observer) => {
            observer.disconnect();
        });
    }
}
