import type { ULabel } from "../index";
import { ToolboxItem } from "../toolbox";
import { ULabelAnnotation } from "../annotation";
import { ULabelSubtask } from "../subtask";
import { is_annotation_selected } from "../selection";
import { get_local_storage_item, set_local_storage_item } from "../utilities";
import {
    BBOX_SVG,
    DELETE_BBOX_SVG,
    BBOX3_SVG,
    POINT_SVG,
    POLYGON_SVG,
    DELETE_POLYGON_SVG,
    CONTOUR_SVG,
    TBAR_SVG,
    POLYLINE_SVG,
    WHOLE_IMAGE_SVG,
    GLOBAL_SVG,
} from "../../src/blobs";

// Eye icon for the per-entry isolate button; `currentColor` follows the theme
const ISOLATE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/></svg>`;

// Keyed by `${spatial_type}|${color}`
const ICON_URL_CACHE: Map<string, string> = new Map();

/**
 * Toolbox item for displaying and navigating annotations in a list
 */
export class AnnotationListToolboxItem extends ToolboxItem {
    private ulabel: ULabel;
    private group_by_class: boolean = false;
    private is_collapsed: boolean = false;
    private sync_scheduled: boolean = false;

    constructor(ulabel: ULabel) {
        super();
        this.ulabel = ulabel;

        this.add_styles();
        this.add_event_listeners();
    }

    /**
     * Create the css for this ToolboxItem and append it to the page.
     */
    protected add_styles() {
        const css = `
        #toolbox .annotation-list-toolbox-item {
            padding: 0.5rem 0;
        }

        #toolbox .annotation-list-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0 1.5rem;
            cursor: pointer;
        }

        #toolbox .annotation-list-title {
            margin: 0.5rem 0;
            font-size: 1rem;
            font-weight: 600;
        }

        #toolbox .annotation-list-toggle-btn {
            background: none;
            border: none;
            color: inherit;
            font-size: 1rem;
            cursor: pointer;
            padding: 0.25rem;
            width: 24px;
            height: 24px;
        }

        #toolbox .annotation-list-toggle-btn:hover {
            background-color: rgba(0, 128, 255, 0.1);
        }

        #toolbox .annotation-list-show-all-btn {
            display: none;
            margin-left: auto;
            margin-right: 0.5rem;
            padding: 0.15rem 0.5rem;
            border: 1px solid rgba(128, 128, 128, 0.5);
            border-radius: 4px;
            background: none;
            color: inherit;
            font-size: 0.75rem;
            cursor: pointer;
        }

        #toolbox .annotation-list-show-all-btn:hover {
            background-color: rgba(0, 128, 255, 0.1);
        }

        #toolbox .annotation-list-item-isolate {
            display: inline-flex;
            flex-shrink: 0;
            width: 20px;
            height: 20px;
            padding: 2px;
            border: none;
            border-radius: 4px;
            background: none;
            color: inherit;
            opacity: 0.4;
            cursor: pointer;
        }

        #toolbox .annotation-list-item-isolate svg {
            width: 100%;
            height: 100%;
        }

        #toolbox .annotation-list-item-isolate:hover {
            opacity: 1;
            background-color: rgba(0, 128, 255, 0.15);
        }

        #toolbox .annotation-list-item-isolate.active {
            opacity: 1;
            color: rgb(0, 128, 255);
        }

        #toolbox .annotation-list-item-deprecated {
            flex-shrink: 0;
            color: gray;
            cursor: help;
        }

        #toolbox .annotation-list-content {
            display: block;
            padding: 0 1rem;
        }

        #toolbox .annotation-list-options {
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
            padding: 0.5rem;
            font-size: 0.85rem;
        }

        #toolbox .annotation-list-option {
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        #toolbox .annotation-list-option input[type="checkbox"] {
            cursor: pointer;
        }

        #toolbox .annotation-list-option label {
            cursor: pointer;
            user-select: none;
        }

        #toolbox .annotation-list-container {
            max-height: 300px;
            overflow-y: auto;
            border: 1px solid rgba(128, 128, 128, 0.3);
            border-radius: 4px;
            margin: 0.5rem 0;
        }

        #toolbox .annotation-list-empty {
            padding: 1rem;
            text-align: center;
            color: gray;
            font-style: italic;
        }

        #toolbox .annotation-list-item {
            padding: 0.5rem;
            border-bottom: 1px solid rgba(128, 128, 128, 0.2);
            cursor: pointer;
            transition: background-color 150ms;
            content-visibility: auto;
            /* Content-box height: a rendered row is 24px of content + 1rem padding + 1px border */
            contain-intrinsic-size: auto 24px;
        }

        #toolbox .annotation-list-item:last-child {
            border-bottom: none;
        }

        #toolbox .annotation-list-item:hover {
            background-color: rgba(0, 128, 255, 0.1);
        }

        #toolbox .annotation-list-item.highlighted,
        #toolbox .annotation-list-item.selected {
            background-color: rgba(0, 128, 255, 0.2);
        }

        #toolbox .annotation-list-item-header {
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        #toolbox .annotation-list-item-icon {
            width: 20px;
            height: 20px;
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        #toolbox .annotation-list-item-icon img {
            width: 100%;
            height: 100%;
        }

        #toolbox .annotation-list-item-text {
            flex: 1;
            font-size: 0.85rem;
        }

        #toolbox .annotation-list-item-class {
            font-weight: 600;
        }

        #toolbox .annotation-list-item-id {
            color: gray;
            font-size: 0.75rem;
        }

        #toolbox .annotation-list-class-group {
            margin-bottom: 0.5rem;
        }

        #toolbox .annotation-list-class-group-header {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            padding: 0.5rem;
            background-color: rgba(128, 128, 128, 0.1);
            font-weight: 600;
            font-size: 0.9rem;
        }

        #toolbox .annotation-list-class-group-color {
            width: 14px;
            height: 14px;
            border-radius: 2px;
            flex-shrink: 0;
        }

        #toolbox .annotation-list-class-group-count {
            margin-left: auto;
            color: gray;
            font-size: 0.8rem;
            font-weight: normal;
        }

        .ulabel-night #toolbox .annotation-list-container {
            border-color: rgba(255, 255, 255, 0.3);
        }

        .ulabel-night #toolbox .annotation-list-item {
            border-bottom-color: rgba(255, 255, 255, 0.2);
        }

        .ulabel-night #toolbox .annotation-list-item:hover {
            background-color: rgba(100, 149, 237, 0.2);
        }

        .ulabel-night #toolbox .annotation-list-item.highlighted,
        .ulabel-night #toolbox .annotation-list-item.selected {
            background-color: rgba(100, 149, 237, 0.3);
        }

        .ulabel-night #toolbox .annotation-list-class-group-header {
            background-color: rgba(255, 255, 255, 0.1);
        }

        .annotation-navigation-toast {
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background-color: rgba(0, 0, 0, 0.85);
            color: white;
            padding: 12px 24px;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 600;
            pointer-events: none;
            z-index: 10000;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            opacity: 0;
            transition: opacity 0.3s ease-in-out;
        }

        .annotation-navigation-toast.show {
            opacity: 1;
        }

        .ulabel-night .annotation-navigation-toast {
            background-color: rgba(255, 255, 255, 0.9);
            color: black;
            box-shadow: 0 4px 12px rgba(255, 255, 255, 0.3);
        }
        `;

        const style_id = "annotation-list-toolbox-styles";

        if (document.getElementById(style_id)) return;

        const head = document.head || document.querySelector("head");
        const style = document.createElement("style");

        style.appendChild(document.createTextNode(css));
        style.id = style_id;

        head.appendChild(style);
    }

    /**
     * Initialize event listeners for this toolbox item
     */
    private add_event_listeners() {
        // Toggle button to show/hide annotation list (click anywhere on header)
        $(document).on("click.ulabel", ".annotation-list-header", () => {
            this.is_collapsed = !this.is_collapsed;
            set_local_storage_item("ulabel_annotation_list_collapsed", this.is_collapsed ? "true" : "false");
            this.update_list();
        });

        // Deprecated focus lives on the subtask, so the canvas follows the list
        $(document).on("change.ulabel", "#annotation-list-show-deprecated", (e) => {
            this.ulabel.set_focus_deprecated(this.ulabel.get_current_subtask_key(), (e.target as HTMLInputElement).checked);
        });

        // Group by class checkbox
        $(document).on("change.ulabel", "#annotation-list-group-by-class", (e) => {
            this.group_by_class = (e.target as HTMLInputElement).checked;
            set_local_storage_item("ulabel_annotation_list_group_by_class", this.group_by_class ? "true" : "false");
            this.update_list();
        });

        // Edit focus lives on the subtask, so the canvas dims with the list
        $(document).on("change.ulabel", "#annotation-list-edited-only", (e) => {
            this.ulabel.set_focus_edited(this.ulabel.get_current_subtask_key(), (e.target as HTMLInputElement).checked);
        });

        // Click on annotation list item to fly to it; Ctrl+click toggles its selection instead
        $(document).on("click.ulabel", ".annotation-list-item", (e) => {
            const annotation_id = $(e.currentTarget).data("annotation-id");
            if (!annotation_id) return;
            if (e.ctrlKey || e.metaKey) {
                this.ulabel.select_annotations([String(annotation_id)], "toggle");
                this.ulabel.suppress_hover_until_move(e);
                return;
            }
            this.ulabel.fly_to_annotation_id(annotation_id, null, this.ulabel.config.fly_to_max_zoom);
        });

        // Per-entry isolate toggle; must not bubble into the fly-to click above
        $(document).on("click.ulabel", ".annotation-list-item-isolate", (e) => {
            e.stopPropagation();
            const annotation_id = $(e.currentTarget).closest(".annotation-list-item").data("annotation-id");
            if (!annotation_id) return;
            const id = String(annotation_id);
            this.ulabel.isolate_annotation(this.ulabel.get_isolated_annotation_ids().includes(id) ? null : id);
        });

        // Header button; must not bubble into the collapse toggle
        $(document).on("click.ulabel", "#annotation-list-show-all", (e) => {
            e.stopPropagation();
            this.ulabel.isolate_annotation(null);
        });

        // Hover on annotation list item to highlight annotation on canvas
        $(document).on("mouseenter.ulabel", ".annotation-list-item", (e) => {
            if (this.ulabel.is_context_menu_open()) return;
            this.ulabel.release_hover_suppression(e);
            const annotation_id = $(e.currentTarget).data("annotation-id");
            if (annotation_id) {
                this.highlight_from_list(String(annotation_id));
            }
        });

        // A selection click hides the canvas outline; bring it back once the mouse moves
        $(document).on("mousemove.ulabel", ".annotation-list-item", (e) => {
            if (this.ulabel.is_context_menu_open()) return;
            if (!this.ulabel.release_hover_suppression(e)) return;
            const annotation_id = $(e.currentTarget).data("annotation-id");
            if (annotation_id) {
                this.highlight_from_list(String(annotation_id));
            }
        });

        // Remove highlight when mouse leaves the list item
        $(document).on("mouseleave.ulabel", ".annotation-list-item", () => {
            // The menu holds the highlight until it closes
            if (this.ulabel.is_context_menu_open()) return;
            $(".annotation-list-item").removeClass("highlighted");
            // Clear the edit candidate and edit suggestion
            const current_subtask = this.ulabel.get_current_subtask();
            current_subtask.state.edit_candidate = null;
            this.ulabel.hide_global_edit_suggestion();
            this.ulabel.hide_edit_suggestion();
        });

        // Right-click a list item for its context menu. The mousedown just before
        // dismissed any open menu (and its hover), so re-highlight first.
        $(document).on("contextmenu.ulabel", ".annotation-list-item", (e) => {
            e.preventDefault();
            const annotation_id = $(e.currentTarget).data("annotation-id");
            if (!annotation_id || this.ulabel.get_current_subtask().state.active_id != null) return;
            // The menu target is highlighted even right after a selection click
            this.ulabel.state.hover_suppressed_at = null;
            this.highlight_from_list(String(annotation_id));
            this.ulabel.show_context_menu(String(annotation_id), e.clientX!, e.clientY!);
        });

        // Listen for mousemove on the annbox to sync list highlighting from canvas
        $(document).on("mousemove.ulabel", `#${this.ulabel.config.annbox_id}`, () => {
            // Use requestAnimationFrame to avoid excessive calls
            if (!this.sync_scheduled) {
                this.sync_scheduled = true;
                requestAnimationFrame(() => {
                    this.sync_highlight_from_canvas();
                    this.sync_scheduled = false;
                });
            }
        });

        // Also listen for mouseleave on annbox to clear highlights when leaving the canvas area
        $(document).on("mouseleave.ulabel", `#${this.ulabel.config.annbox_id}`, () => {
            // Don't clear if we're hovering over a list item
            if (!$(".annotation-list-item:hover").length) {
                $(".annotation-list-item").removeClass("highlighted");
            }
        });
    }

    /**
     * Build and update the annotation list display
     */
    private update_list() {
        const content = document.querySelector<HTMLDivElement>("#annotation-list-content");
        const toggle_btn = document.querySelector<HTMLButtonElement>("#annotation-list-toggle");

        if (!content || !toggle_btn) return;

        const show_all_btn = document.querySelector<HTMLButtonElement>("#annotation-list-show-all");
        if (show_all_btn) {
            show_all_btn.style.display = this.ulabel.get_isolated_annotation_ids().length > 0 ? "inline-block" : "none";
        }

        // Update toggle button
        toggle_btn.innerText = this.is_collapsed ? "▼" : "▲";
        content.style.display = this.is_collapsed ? "none" : "block";

        if (this.is_collapsed) return;

        // Get current subtask
        const current_subtask = this.ulabel.get_current_subtask();
        if (!current_subtask) return;

        // The keybind, API, and subtask switches all change it outside the checkbox
        const edited_only_input = document.querySelector<HTMLInputElement>("#annotation-list-edited-only");
        if (edited_only_input) edited_only_input.checked = current_subtask.focus_edited === true;
        const show_deprecated_input = document.querySelector<HTMLInputElement>("#annotation-list-show-deprecated");
        if (show_deprecated_input) show_deprecated_input.checked = current_subtask.focus_deprecated === true;

        // Build the list HTML
        const list_container = document.querySelector<HTMLDivElement>("#annotation-list-container");
        if (!list_container) return;

        const annotations = this.get_filtered_annotations(current_subtask);

        if (annotations.length === 0) {
            list_container.innerHTML = "<div class=\"annotation-list-empty\">No annotations</div>";
            return;
        }

        if (this.group_by_class) {
            list_container.innerHTML = this.build_grouped_list_html(annotations, current_subtask);
        } else {
            list_container.innerHTML = this.build_flat_list_html(annotations, current_subtask);
        }
    }

    /**
     * Get filtered annotations based on current options
     */
    private get_filtered_annotations(subtask: ULabelSubtask): ULabelAnnotation[] {
        const annotations: ULabelAnnotation[] = [];
        const subtask_key = this.ulabel.get_current_subtask_key();

        for (const annotation_id of subtask.annotations.ordering) {
            const annotation = subtask.annotations.access[annotation_id];

            // Deprecated annotations are in focus only under deprecated focus
            if (this.ulabel.is_annotation_defocused(annotation, subtask_key)) {
                continue;
            }

            annotations.push(annotation);
        }

        return annotations;
    }

    /**
     * Build HTML for flat (non-grouped) list
     */
    private build_flat_list_html(annotations: ULabelAnnotation[], subtask: ULabelSubtask): string {
        const class_def_by_id = this.build_class_def_by_id(subtask);
        let html = "";

        for (let i = 0; i < annotations.length; i++) {
            const annotation = annotations[i];
            const class_id = this.get_annotation_class_id(annotation);
            const class_def = class_def_by_id.get(class_id);
            const class_name = class_def ? class_def.name : "Unknown";
            const color = this.ulabel.color_info[class_id] || "#cccccc";
            const icon_url = this.get_spatial_type_icon_url(annotation.spatial_type!, color);

            html += `
                <div class="annotation-list-item${this.build_selected_class(annotation)}" data-annotation-id="${annotation.id}" data-annotation-idx="${i}">
                    <div class="annotation-list-item-header">
                        <div class="annotation-list-item-icon"><img src="${icon_url}" alt=""></div>
                        <div class="annotation-list-item-text">
                            <span class="annotation-list-item-class">${class_name}</span>
                            <span class="annotation-list-item-id">#${i}</span>
                        </div>
                        ${this.build_deprecated_marker_html(annotation)}
                        ${this.build_isolate_button_html(annotation)}
                    </div>
                </div>
            `;
        }

        return html;
    }

    /**
     * Build HTML for grouped (by class) list
     */
    private build_grouped_list_html(annotations: ULabelAnnotation[], subtask: ULabelSubtask): string {
        const class_def_by_id = this.build_class_def_by_id(subtask);
        const overall_idx_by_annotation = new Map(annotations.map((annotation, idx) => [annotation, idx]));

        // Group annotations by class
        const groups: { [class_id: number]: ULabelAnnotation[] } = {};

        for (const annotation of annotations) {
            const class_id = this.get_annotation_class_id(annotation);
            if (!groups[class_id]) {
                groups[class_id] = [];
            }
            groups[class_id].push(annotation);
        }

        // Build the render order: first walk class_defs in declared order so the
        // group headers appear in the same order as the AnnotationIDToolboxItem.
        // Then append any orphan class_ids (not in class_defs) as a defensive
        // fallback so we never silently drop annotations.
        const ordered_class_ids: number[] = [];
        const seen_class_ids: Set<number> = new Set();
        for (const def of subtask.class_defs) {
            if (groups[def.id]) {
                ordered_class_ids.push(def.id);
                seen_class_ids.add(def.id);
            }
        }
        const orphan_class_ids = Object.keys(groups)
            .map((id_str) => parseInt(id_str))
            .filter((id) => !seen_class_ids.has(id))
            .sort((a, b) => a - b);
        for (const id of orphan_class_ids) {
            ordered_class_ids.push(id);
        }

        // Build HTML for each group
        let html = "";

        for (const class_id of ordered_class_ids) {
            const group_annotations = groups[class_id];
            const class_def = class_def_by_id.get(class_id);
            const class_name = class_def ? class_def.name : "Unknown";
            const color = this.ulabel.color_info[class_id] || "#cccccc";

            html += `
                <div class="annotation-list-class-group">
                    <div class="annotation-list-class-group-header">
                        <div class="annotation-list-class-group-color" style="background-color: ${color};"></div>
                        <span>${class_name}</span>
                        <span class="annotation-list-class-group-count">(${group_annotations.length})</span>
                    </div>
            `;

            for (let i = 0; i < group_annotations.length; i++) {
                const annotation = group_annotations[i];
                const overall_idx = overall_idx_by_annotation.get(annotation);
                const icon_url = this.get_spatial_type_icon_url(annotation.spatial_type!, color);

                html += `
                    <div class="annotation-list-item${this.build_selected_class(annotation)}" data-annotation-id="${annotation.id}" data-annotation-idx="${overall_idx}">
                        <div class="annotation-list-item-header">
                            <div class="annotation-list-item-icon" style="margin-left: 0.5rem;"><img src="${icon_url}" alt=""></div>
                            <div class="annotation-list-item-text">
                                <span class="annotation-list-item-id">#${i}</span>
                            </div>
                            ${this.build_deprecated_marker_html(annotation)}
                            ${this.build_isolate_button_html(annotation)}
                        </div>
                    </div>
                `;
            }

            html += `</div>`;
        }

        return html;
    }

    private build_selected_class(annotation: ULabelAnnotation): string {
        return is_annotation_selected(this.ulabel, annotation) ? " selected" : "";
    }

    private build_deprecated_marker_html(annotation: ULabelAnnotation): string {
        if (!annotation.deprecated) return "";
        const sources = Object.entries(annotation.deprecated_by ?? {}).filter(([, value]) => value).map(([key]) => key);
        // deprecated_by keys can come from loaded JSON
        const title = `Deprecated by: ${sources.join(", ")}`.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
        return `<span class="annotation-list-item-deprecated" title="${title}">&#8856;</span>`;
    }

    private build_isolate_button_html(annotation: ULabelAnnotation): string {
        const active = this.ulabel.get_isolated_annotation_ids().includes(annotation.id!);
        const title = active ? "Show all annotations" : "Isolate this annotation";
        return `<button class="annotation-list-item-isolate${active ? " active" : ""}" title="${title}">${ISOLATE_SVG}</button>`;
    }

    /**
     * Get a data URL for the colored icon of a given spatial type. Rendering it as an
     * <img> keeps each row to one DOM node instead of a full inline Inkscape SVG.
     */
    private get_spatial_type_icon_url(spatial_type: string, color: string): string {
        const cache_key = `${spatial_type}|${color}`;
        const cached = ICON_URL_CACHE.get(cache_key);
        if (cached !== undefined) return cached;

        let svg = "";

        switch (spatial_type) {
            case "bbox":
                svg = BBOX_SVG;
                break;
            case "delete_bbox":
                svg = DELETE_BBOX_SVG;
                break;
            case "bbox3":
                svg = BBOX3_SVG;
                break;
            case "point":
                svg = POINT_SVG;
                break;
            case "polygon":
                svg = POLYGON_SVG;
                break;
            case "delete_polygon":
                svg = DELETE_POLYGON_SVG;
                break;
            case "contour":
                svg = CONTOUR_SVG;
                break;
            case "tbar":
                svg = TBAR_SVG;
                break;
            case "polyline":
                svg = POLYLINE_SVG;
                break;
            case "whole-image":
                svg = WHOLE_IMAGE_SVG;
                break;
            case "global":
                svg = GLOBAL_SVG;
                break;
            default:
                svg = BBOX_SVG; // fallback
                break;
        }

        // Color the SVG by replacing stroke/fill colors
        // The SVGs use various colors, so we'll replace common ones
        svg = svg.replace(/stroke:#[0-9a-fA-F]{6}/g, `stroke:${color}`);
        svg = svg.replace(/fill:#[0-9a-fA-F]{6}/g, `fill:${color}`);

        const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
        ICON_URL_CACHE.set(cache_key, url);
        return url;
    }

    /**
     * Get the primary class ID for an annotation
     */
    private get_annotation_class_id(annotation: ULabelAnnotation): number {
        if (!annotation.classification_payloads || annotation.classification_payloads.length === 0) {
            return 0;
        }

        // Find the classification payload with the highest confidence
        let max_confidence = -1;
        let class_id = annotation.classification_payloads[0].class_id;

        for (const payload of annotation.classification_payloads) {
            if (payload.confidence > max_confidence) {
                max_confidence = payload.confidence;
                class_id = payload.class_id;
            }
        }

        return class_id;
    }

    /**
     * Build a Map from class id to ClassDefinition for the given subtask. The
     * returned map is intended to be used for the duration of a single render so
     * that per-annotation class lookups don't repeat a linear search through
     * `subtask.class_defs`.
     */
    private build_class_def_by_id(subtask: ULabelSubtask): Map<number, ULabelSubtask["class_defs"][number]> {
        const map = new Map<number, ULabelSubtask["class_defs"][number]>();
        for (const def of subtask.class_defs) {
            map.set(def.id, def);
        }
        return map;
    }

    /**
     * Get the HTML for this toolbox item
     */
    public get_html(): string {
        return `
        <div id="annotation-list-container-outer" class="annotation-list-toolbox-item">
            <div class="toolbox-divider"></div>
            <div class="annotation-list-header">
                <h3 class="annotation-list-title">Annotation List</h3>
                <button id="annotation-list-show-all" class="annotation-list-show-all-btn">Show all</button>
                <button id="annotation-list-toggle" class="annotation-list-toggle-btn">▲</button>
            </div>
            <div id="annotation-list-content" class="annotation-list-content">
                <div class="annotation-list-options">
                    <div class="annotation-list-option">
                        <input type="checkbox" id="annotation-list-show-deprecated" />
                        <label for="annotation-list-show-deprecated">Show Deprecated</label>
                    </div>
                    <div class="annotation-list-option">
                        <input type="checkbox" id="annotation-list-group-by-class" />
                        <label for="annotation-list-group-by-class">Group by Class</label>
                    </div>
                    <div class="annotation-list-option">
                        <input type="checkbox" id="annotation-list-edited-only" />
                        <label for="annotation-list-edited-only">Edited Only</label>
                    </div>
                </div>
                <div id="annotation-list-container" class="annotation-list-container">
                    <div class="annotation-list-empty">No annotations</div>
                </div>
            </div>
        </div>
        `;
    }

    /**
     * Returns a unique string for this toolbox item
     */
    public get_toolbox_item_type(): string {
        return "AnnotationList";
    }

    /**
     * Code called after all of ULabel's constructor and initialization code is called
     */
    public after_init(): void {
        // Restore persisted UI state from localStorage
        this.restore_persisted_state();

        // Initial list update
        this.update_list();
    }

    /**
     * Restore persisted UI state (collapsed flag + checkbox toggles) from localStorage.
     */
    private restore_persisted_state(): void {
        const stored_collapsed = get_local_storage_item("ulabel_annotation_list_collapsed");
        if (stored_collapsed === "false") {
            this.is_collapsed = false;
        } else if (stored_collapsed === "true") {
            this.is_collapsed = true;
        }

        const stored_group_by_class = get_local_storage_item("ulabel_annotation_list_group_by_class");
        if (stored_group_by_class === "true") {
            this.group_by_class = true;
        } else if (stored_group_by_class === "false") {
            this.group_by_class = false;
        }

        // Reflect restored values into the checkbox DOM so the UI matches state.
        const group_by_class_input = document.querySelector<HTMLInputElement>("#annotation-list-group-by-class");
        if (group_by_class_input) group_by_class_input.checked = this.group_by_class;
    }

    /**
     * Update the list when annotations change
     */
    public redraw_update(): void {
        this.update_list();
        this.sync_highlight_from_canvas();
    }

    /**
     * Update the list when frame changes
     */
    public frame_update(): void {
        this.update_list();
        this.sync_highlight_from_canvas();
    }

    /**
     * Make a list entry the hovered annotation: list highlight, canvas outline
     * and card, and the edit candidate the keybinds act on.
     */
    private highlight_from_list(annotation_id: string) {
        $(".annotation-list-item").removeClass("highlighted");
        $(`.annotation-list-item[data-annotation-id="${annotation_id}"]`).addClass("highlighted");

        this.ulabel.show_global_edit_suggestion(annotation_id, null, null);

        const current_subtask = this.ulabel.get_current_subtask();
        const annotation = current_subtask.annotations.access[annotation_id];
        // The list only shows in-focus annotations, deprecated ones included under deprecated focus
        if (annotation) {
            current_subtask.state.edit_candidate = {
                annid: annotation.id!,
                spatial_type: annotation.spatial_type!,
                access: 0,
                distance: 0,
                point: [0, 0],
            };
        }
    }

    /**
     * Sync highlighting from canvas hover to list
     * Called when the edit_candidate changes on the canvas
     */
    private sync_highlight_from_canvas() {
        // A frame scheduled by the annbox mousemove handler can still be
        // pending when the instance is destroyed, which nulls this reference.
        if (!this.ulabel) return;
        const current_subtask = this.ulabel.get_current_subtask();
        if (!current_subtask) return;

        const edit_candidate = current_subtask.state.edit_candidate;

        // Remove all highlights first
        $(".annotation-list-item").removeClass("highlighted");

        // If there's an edit candidate, highlight its list item
        if (edit_candidate && edit_candidate.annid) {
            const list_item = $(`.annotation-list-item[data-annotation-id="${edit_candidate.annid}"]`);
            if (list_item.length > 0) {
                list_item.addClass("highlighted");
                // Only scroll into view if toolbox is not collapsed
                const toolbox = $("#" + this.ulabel.config["toolbox_id"]);
                if (!toolbox.hasClass("collapsed")) {
                    list_item[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
                }
            }
        }
    }

    /**
     * Highlight a specific annotation in the list
     * Public method that can be called when flying to an annotation
     */
    public highlight_annotation(annotation_id: string) {
        // Remove all highlights first
        $(".annotation-list-item").removeClass("highlighted");

        // Highlight the specified annotation
        const list_item = $(`.annotation-list-item[data-annotation-id="${annotation_id}"]`);
        if (list_item.length > 0) {
            list_item.addClass("highlighted");
            // Only scroll into view if toolbox is not collapsed
            const toolbox = $("#" + this.ulabel.config["toolbox_id"]);
            if (!toolbox.hasClass("collapsed")) {
                list_item[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
            }
        }
    }
}
