/**
 * Non-spatial (whole-image and global) annotations, shown as chips in a
 * panel over a corner of the image: one group per subtask that allows them.
 *
 * Chips are rebuilt from the subtask's annotations on every redraw, so
 * frame changes, isolation, focus and `set_annotations` all stay in sync.
 */

import type { ULabel } from "../index";
import { ULabelAnnotation, NONSPATIAL_MODES } from "./annotation";
import { get_class_confidences } from "./annotation_operators";
import { is_annotation_isolated_out } from "./isolate";
import { get_local_storage_item, set_local_storage_item } from "./utilities";
import { log_message, LogLevel } from "./error_logging";
import { WHOLE_IMAGE_SVG, GLOBAL_SVG } from "../src/blobs";

export const NONSPATIAL_PANEL_POSITIONS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type NonspatialPanelPosition = typeof NONSPATIAL_PANEL_POSITIONS[number];

const COLLAPSED_STORAGE_KEY = "ulabel_nonspatial_panel_collapsed";
const CURRENT_ONLY_STORAGE_KEY = "ulabel_nonspatial_panel_current_subtask_only";
// Drawn rather than a "×" glyph, whose side bearings push it off-centre
const DELETE_SVG = `<svg width="6" height="6" viewBox="0 0 8 8" aria-hidden="true"><path d="M1 1L7 7M7 1L1 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;

function escape_html(text: string): string {
    return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function subtask_allows_nonspatial(ulabel: ULabel, subtask_key: string): boolean {
    return ulabel.subtasks[subtask_key].allowed_modes.some((mode) => NONSPATIAL_MODES.includes(mode));
}

function get_panel(ulabel: ULabel): JQuery<HTMLElement> {
    return $(`#${ulabel.config.container_id} div.nonspatial_panel`);
}

function get_panel_position(ulabel: ULabel): NonspatialPanelPosition {
    const position = ulabel.config.nonspatial_panel_position;
    return NONSPATIAL_PANEL_POSITIONS.includes(position) ? position : "top-right";
}

/** Whether only the current subtask's group shows: the user's saved choice, else the config default. */
export function is_nonspatial_panel_current_subtask_only(ulabel: ULabel): boolean {
    const saved = get_local_storage_item(CURRENT_ONLY_STORAGE_KEY);
    if (typeof saved === "boolean") return saved;
    return ulabel.config.nonspatial_panel_current_subtask_only === true;
}

/**
 * Html for the chip panel, with one group per subtask allowing whole-image
 * or global annotations. Empty when no subtask does.
 */
export function get_nonspatial_panel_html(ulabel: ULabel): string {
    const keys = Object.keys(ulabel.subtasks).filter((key) => subtask_allows_nonspatial(ulabel, key));
    if (keys.length === 0) return "";
    const collapsed = get_local_storage_item(COLLAPSED_STORAGE_KEY) === true;
    const groups = keys.map((key) => `
            <div id="fad_st__${key}" class="frame_annotation_dialog nonspatial_group fad_st__${key}" data-subtask="${key}">
                <div class="ns_group_header">
                    <span class="fad_st_name">${escape_html(String(ulabel.subtasks[key].display_name ?? key))}</span>
                    <a href="#" class="add-glob-button" title="Add">+</a>
                </div>
                <div class="fad_annotation_rows"></div>
            </div>`).join("");
    // Only worth offering with more than one subtask
    let current_only_toggle = "";
    if (keys.length > 1) {
        const checked = is_nonspatial_panel_current_subtask_only(ulabel) ? " checked" : "";
        current_only_toggle = `
                <label class="ns_current_only" title="Show only the current subtask's labels">
                    <input type="checkbox" class="ns_current_only_toggle"${checked}>
                    Show current subtask only
                </label>`;
    }
    return `
        <div class="nonspatial_panel ns_pos__${get_panel_position(ulabel)}${collapsed ? " ns_collapsed" : ""} ulabel-hidden">
            <div class="ns_panel_header">
                <a href="#" class="ns_panel_toggle" title="${collapsed ? "Expand" : "Collapse"}">${collapsed ? "&#9656;" : "&#9662;"}</a>
                <span class="ns_panel_title">Image labels</span>${current_only_toggle}
            </div>
            <div class="ns_panel_body">${groups}
            </div>
            <div class="ns_hover_card"></div>
        </div>`;
}

/**
 * The annotation's top class (highest confidence, first on ties) and that confidence.
 * Null without classification payloads.
 */
export function get_nonspatial_top_class(
    annotation: ULabelAnnotation,
): { class_id: number; confidence: number } | null {
    let top: { class_id: number; confidence: number } | null = null;
    for (const payload of annotation.classification_payloads ?? []) {
        if (top === null || payload.confidence > top.confidence) {
            top = { class_id: payload.class_id, confidence: payload.confidence };
        }
    }
    return top;
}

/** Chip colour: the colour of the payload's top class, else the default annotation colour. */
export function get_nonspatial_annotation_color(
    ulabel: ULabel,
    classification_payloads: ULabelAnnotation["classification_payloads"] | null,
    subtask_key: string | null = null,
): string {
    const key = subtask_key ?? ulabel.get_current_subtask_key();
    const payloads = classification_payloads ?? ulabel.subtasks[key].state.id_payload;
    const top = get_nonspatial_top_class({ classification_payloads: payloads } as ULabelAnnotation);
    if (top !== null) {
        // color_info is what set_class_color updates; class_defs only hold the loaded colour
        const color = ulabel.color_info[top.class_id] ??
            ulabel.subtasks[key].class_defs.find((def) => String(def.id) === String(top.class_id))?.color;
        if (color) return color;
    }
    return ulabel.config.default_annotation_color;
}

/** Whether the annotation gets a chip at all: live, not isolated out, and on the current frame. */
export function is_nonspatial_annotation_shown(ulabel: ULabel, annotation: ULabelAnnotation, subtask_key: string): boolean {
    if (annotation.deprecated) return false;
    if (is_annotation_isolated_out(ulabel, annotation, subtask_key)) return false;
    const frame = get_nonspatial_frame(annotation);
    return frame === null || frame === ulabel.state.current_frame;
}

type NonspatialSlotQuery = Pick<ULabelAnnotation, "spatial_type" | "frame"> & { id?: string | null };

/** The frame a non-spatial annotation applies to; null for every frame (global, single-frame data). */
function get_nonspatial_frame(annotation: NonspatialSlotQuery): number | null {
    if (annotation.spatial_type === "global") return null;
    const frame = annotation.frame as unknown;
    return frame == null || frame === "undefined" ? null : Number(frame);
}

/**
 * Whether a `single_nonspatial_annotation` subtask already has a live
 * non-spatial annotation (other than this one) covering the same frame, so
 * this one may not be added or restored. A global annotation covers every
 * frame. Always false for spatial annotations and other subtasks.
 */
export function is_nonspatial_answer_taken(ulabel: ULabel, subtask_key: string, annotation: NonspatialSlotQuery): boolean {
    const subtask = ulabel.subtasks[subtask_key];
    if (subtask?.single_nonspatial_annotation !== true) return false;
    if (!NONSPATIAL_MODES.includes(annotation.spatial_type!)) return false;
    const frame = get_nonspatial_frame(annotation);
    return subtask.annotations.ordering.some((id) => {
        const other = subtask.annotations.access[id];
        if (id === annotation.id || other.deprecated || !NONSPATIAL_MODES.includes(other.spatial_type!)) return false;
        const other_frame = get_nonspatial_frame(other);
        return frame === null || other_frame === null || frame === other_frame;
    });
}

/** Whether `+` may add a non-spatial annotation in this mode to the subtask on the current frame. */
export function can_add_nonspatial_annotation(ulabel: ULabel, subtask_key: string, spatial_type: string): boolean {
    return !is_nonspatial_answer_taken(ulabel, subtask_key, {
        spatial_type: spatial_type as ULabelAnnotation["spatial_type"],
        frame: ulabel.state.current_frame,
    });
}

/** Warn when loaded data already breaks `single_nonspatial_annotation`. The extras are kept. */
export function warn_extra_nonspatial_annotations(ulabel: ULabel, subtask_key: string): void {
    const subtask = ulabel.subtasks[subtask_key];
    if (subtask?.single_nonspatial_annotation !== true) return;
    const clashing = subtask.annotations.ordering.filter((id) => {
        const annotation = subtask.annotations.access[id];
        return !annotation.deprecated && is_nonspatial_answer_taken(ulabel, subtask_key, annotation);
    });
    if (clashing.length > 0) {
        log_message(
            `Subtask "${subtask_key}" has single_nonspatial_annotation set, but ${clashing.length} whole-image/global ` +
            "annotations share a frame. They are kept; new ones are blocked until the extras are removed.",
            LogLevel.WARNING,
            true,
        );
    }
}

function get_chip_shape(ulabel: ULabel, annotation: ULabelAnnotation, subtask_key: string): string {
    const editable = !ulabel.subtasks[subtask_key].is_read_only();
    const show_note = ulabel.config.nonspatial_notes !== false &&
        (editable || (annotation.text_payload ?? "") !== "");
    return `${editable}|${show_note}`;
}

function build_chip(ulabel: ULabel, annotation: ULabelAnnotation, subtask_key: string): JQuery<HTMLElement> {
    const id = annotation.id;
    const shape = get_chip_shape(ulabel, annotation, subtask_key);
    const [editable, show_note] = shape.split("|").map((flag) => flag === "true");
    const svg = annotation.spatial_type === "global" ? GLOBAL_SVG : WHOLE_IMAGE_SVG;
    const row = $(`<div id="row__${id}" class="fad_row ns_chip"></div>`)
        .attr("data-subtask", subtask_key)
        .attr("data-shape", shape);
    const main = $(`<div class="ns_chip_main"></div>`).append(
        $(`<span id="icon__${id}" class="fad_type_icon"></span>`).html(svg),
        $(`<span class="ns_chip_class"></span>`),
        $(`<span class="ns_chip_score"></span>`),
    );
    if (editable) {
        main.append(
            $(`<a href="#" id="reclf__${id}" class="fad_button reclf" title="Change class">&#9998;</a>`),
            $(`<a href="#" id="delete__${id}" class="fad_button delete" title="Delete">${DELETE_SVG}</a>`),
        );
    }
    row.append(main);
    if (show_note) {
        row.append(
            $(`<textarea id="note__${id}" class="nonspatial_note" placeholder="Notes..." rows="1"></textarea>`)
                .prop("readOnly", !editable),
        );
    }
    return row;
}

function update_chip(ulabel: ULabel, row: JQuery<HTMLElement>, annotation: ULabelAnnotation, subtask_key: string): void {
    const subtask = ulabel.subtasks[subtask_key];
    const top = get_nonspatial_top_class(annotation);
    const class_name = top === null ?
        "Unknown" :
        subtask.class_defs.find((def) => String(def.id) === String(top.class_id))?.name ?? String(top.class_id);
    row.find(`#icon__${annotation.id}`).css(
        "background-color",
        get_nonspatial_annotation_color(ulabel, annotation.classification_payloads, subtask_key),
    );
    row.find("span.ns_chip_class").text(class_name);
    // A certain label needs no score
    const score = top !== null && top.confidence < 1 ? top.confidence.toFixed(2) : "";
    row.find("span.ns_chip_score").text(score).toggle(score !== "");
    const note = row.find("textarea.nonspatial_note");
    if (note.length > 0 && !note.is(":focus")) note.val(annotation.text_payload ?? "");

    const defocused = ulabel.is_annotation_defocused(annotation, subtask_key);
    const defocused_opacity = subtask.state.defocused_opacity;
    row.toggleClass("ns_defocused", defocused);
    row.toggle(!defocused || defocused_opacity > 0);
    row.css("opacity", defocused ? defocused_opacity : "");
}

/** Draw or update one annotation's chip; does not remove anything. */
export function draw_nonspatial_annotation(ulabel: ULabel, annotation: ULabelAnnotation, subtask_key: string | null = null): void {
    const key = subtask_key ?? ulabel.get_current_subtask_key();
    const rows = $(`#${ulabel.config.container_id} div#fad_st__${key} div.fad_annotation_rows`);
    let row = rows.find(`div#row__${annotation.id}`);
    if (row.length > 0 && row.attr("data-shape") !== get_chip_shape(ulabel, annotation, key)) {
        const replacement = build_chip(ulabel, annotation, key);
        row.replaceWith(replacement);
        row = replacement;
    } else if (row.length === 0) {
        row = build_chip(ulabel, annotation, key);
        rows.append(row);
    }
    update_chip(ulabel, row, annotation, key);
    // A new chip can fill a single-answer subtask, hiding its "+"
    update_nonspatial_panel(ulabel);
}

/**
 * Rebuild a subtask's chips: one per shown non-spatial annotation, in
 * annotation order. Stale chips (deleted, other frame, isolated out) go.
 */
export function redraw_nonspatial_annotations(ulabel: ULabel, subtask_key: string): void {
    const subtask = ulabel.subtasks[subtask_key];
    const rows = $(`#${ulabel.config.container_id} div#fad_st__${subtask_key} div.fad_annotation_rows`);
    if (rows.length === 0) return;
    const shown_ids: string[] = [];
    for (const id of subtask.annotations.ordering) {
        const annotation = subtask.annotations.access[id];
        if (!NONSPATIAL_MODES.includes(annotation.spatial_type!)) continue;
        if (!is_nonspatial_annotation_shown(ulabel, annotation, subtask_key)) continue;
        draw_nonspatial_annotation(ulabel, annotation, subtask_key);
        shown_ids.push(`row__${id}`);
    }
    const shown = new Set(shown_ids);
    rows.children("div.fad_row").each((_, element) => {
        if (!shown.has(element.id)) element.remove();
    });
    // Moving a node blurs it, so only reorder when the order is wrong
    const current_ids = rows.children("div.fad_row").toArray().map((element) => element.id);
    if (current_ids.some((id, index) => id !== shown_ids[index])) {
        for (const id of shown_ids) rows.append(rows.children(`div#${id}`));
    }
    update_nonspatial_panel(ulabel);
}

/** Remove one chip, e.g. after a delete. */
export function clear_nonspatial_annotation(ulabel: ULabel, annotation_id: string): void {
    $(`#${ulabel.config.container_id} div#row__${annotation_id}`).remove();
    update_nonspatial_panel(ulabel);
}

/**
 * Sync group and panel visibility. A group is active (highlighted, "+" shown
 * when editable) for the current subtask in a non-spatial mode; it shows when
 * active or holding a chip, unless its subtask is hidden or only the current
 * subtask is shown. The panel shows when any group does.
 */
export function update_nonspatial_panel(ulabel: ULabel): void {
    const panel = get_panel(ulabel);
    if (panel.length === 0) return;
    const current_key = ulabel.get_current_subtask_key();
    const current_only = is_nonspatial_panel_current_subtask_only(ulabel);
    let any_shown = false;
    panel.find("div.nonspatial_group").each((_, element) => {
        const group = $(element);
        const key = group.attr("data-subtask")!;
        const subtask = ulabel.subtasks[key];
        if (subtask === undefined) return;
        const active = key === current_key && NONSPATIAL_MODES.includes(subtask.state.annotation_mode);
        const has_chips = group.find("div.fad_row").length > 0;
        const shown = !ulabel.is_subtask_hidden(key) &&
            (!current_only || key === current_key) &&
            (active || has_chips);
        group.toggleClass("active", active);
        group.toggleClass("edit_locked", ulabel.is_subtask_edit_locked(key));
        group.toggleClass("answer_taken", active && !can_add_nonspatial_annotation(ulabel, key, subtask.state.annotation_mode));
        group.toggleClass("ulabel-hidden", !shown);
        any_shown ||= shown;
    });
    panel.toggleClass("ulabel-hidden", !any_shown);
}

/** Collapse or expand the chip panel; the choice persists in local storage. */
export function set_nonspatial_panel_collapsed(ulabel: ULabel, collapsed: boolean): void {
    const panel = get_panel(ulabel);
    panel.toggleClass("ns_collapsed", collapsed);
    panel.find("a.ns_panel_toggle")
        .html(collapsed ? "&#9656;" : "&#9662;")
        .attr("title", collapsed ? "Expand" : "Collapse");
    if (collapsed) hide_nonspatial_hover_card(ulabel);
    set_local_storage_item(COLLAPSED_STORAGE_KEY, collapsed);
}

/** Show only the current subtask's group, or every group; the choice persists in local storage. */
export function set_nonspatial_panel_current_subtask_only(ulabel: ULabel, current_only: boolean): void {
    set_local_storage_item(CURRENT_ONLY_STORAGE_KEY, current_only);
    get_panel(ulabel).find("input.ns_current_only_toggle").prop("checked", current_only);
    hide_nonspatial_hover_card(ulabel);
    update_nonspatial_panel(ulabel);
}

/**
 * Show the hover card next to a chip: the top classes (up to
 * `confidence_card_classes`) and any `hover_card_text`. Nothing is shown
 * when the chip already says it all.
 */
export function show_nonspatial_hover_card(ulabel: ULabel, annotation_id: string, subtask_key: string): void {
    const panel = get_panel(ulabel);
    const card = panel.find("div.ns_hover_card");
    const annotation = ulabel.subtasks[subtask_key]?.annotations.access[annotation_id];
    const row = panel.find(`div#row__${annotation_id}`);
    if (annotation == null || row.length === 0) {
        hide_nonspatial_hover_card(ulabel);
        return;
    }
    const limit = Math.max(1, Math.floor(ulabel.config.confidence_card_classes));
    const confidences = get_class_confidences(annotation, ulabel.subtasks[subtask_key].class_defs).slice(0, limit);
    const host_lines = ulabel.get_hover_card_text_lines(annotation, subtask_key);
    if (confidences.length <= 1 && host_lines.length === 0) {
        hide_nonspatial_hover_card(ulabel);
        return;
    }
    card.empty();
    for (const entry of confidences) {
        card.append($(`<div class="ns_hover_confidence"></div>`).text(`${entry.name}: ${entry.confidence.toFixed(2)}`));
    }
    for (const line of host_lines) {
        card.append($(`<div class="ns_hover_host_text"></div>`).text(line));
    }
    card.css({ top: `${row.offset()!.top - panel.offset()!.top}px`, display: "block" });
}

export function hide_nonspatial_hover_card(ulabel: ULabel): void {
    get_panel(ulabel).find("div.ns_hover_card").css("display", "none");
}
