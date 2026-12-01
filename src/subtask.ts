import type { ULabelSpatialType, ClassDefinition, ULabelAction, ULabelActionCandidate } from "../index";
import { ULabelAnnotation } from "./annotation";

/**
 * Position information for a dialog
 */
export type ULabelDialogPosition = {
    left: number;
    top: number;
    pin: string;
};

export class ULabelSubtask {
    public actions: { stream: ULabelAction[]; undone_stack: ULabelAction[] };
    public class_ids: number[] = [];
    public class_defs!: ClassDefinition[];
    public annotations!: {
        access: { [key: string]: ULabelAnnotation };
        ordering: string[];
        // `last_edited_at` each host-loaded annotation arrived with, by id.
        // Absent for in-session creations.
        loaded_edited_at?: { [key: string]: string | null };
    };

    public canvas_fid!: string;
    public single_class_mode!: boolean;
    /** At most one live whole-image annotation per frame, or one global annotation (one classification answer). */
    public single_nonspatial_annotation: boolean = false;
    public state!: {
        active_id: string;
        annotation_mode: string;
        edit_candidate: ULabelActionCandidate | null;
        move_candidate: ULabelActionCandidate | null;
        first_explicit_assignment: boolean;
        front_context: CanvasRenderingContext2D;
        hovered_annid: string | null;
        id_payload: number[] | {
            class_id: number;
            confidence: number;
        }[];
        idd_associated_annotation: string;
        // Further annotations a pie pick also applies to (bulk change class / paste)
        idd_batch_ids: string[];
        idd_id: string;
        idd_id_front: string;
        idd_visible: boolean;
        // Class ids currently rendered in the pies (compatible-class subset)
        idd_displayed_class_ids: number[];
        is_in_edit: boolean;
        is_in_move: boolean;
        is_in_progress: boolean;
        starting_complex_polygon: boolean;
        is_in_brush_mode: boolean;
        is_in_erase_mode: boolean;
        is_vanished: boolean;
        visible_dialogs: {
            [key: string]: ULabelDialogPosition;
        };
        fly_to_idx: number | null;
        // The last non-delete class selected; what class focus follows when
        // `focus_active_class` is set. Defocused annotations are still real data.
        selected_class_id: number | null;
        // When set, every other annotation in the subtask is hidden (view-only)
        isolated_annids: string[] | null;
        // Multi-selection, the target of bulk actions (see selection.ts)
        selected_ids: Set<string>;
        defocused_opacity: number;
        // Cache of the layer opacity slider, synced by readjust_subtask_opacities
        layer_opacity: number;
        line_size: number;
    };

    constructor(
        public display_name: string,
        public classes: { name: string; color: string; id: number; keybind: string }[],
        public allowed_modes: ULabelSpatialType[],
        public resume_from: ULabelAnnotation[],
        // TODO (joshua-dean): Is `task_meta` even used?
        public task_meta: object,
        /**
         * TODO (joshua-dean): Is `annotation_meta` even used?
         * It gets loaded/saved, but I don't see it being used anywhere
         * If it's specifically for user-defined meta that we shouldn't touch,
         * Then that should be documented
         */
        public annotation_meta: object | string,
        public read_only?: boolean,
        public inactive_opacity: number = 0.4,
        /** Focus follows the active class: other classes dim and drop out of input. */
        public focus_active_class: boolean = false,
        /** Only annotations created or modified since load stay in focus. */
        public focus_edited: boolean = false,
        /** Only deprecated annotations stay in focus (and are drawn). */
        public focus_deprecated: boolean = false,
    ) {
        this.actions = {
            stream: [],
            undone_stack: [],
        };
    }

    /**
     * Read-only subtasks refuse user edits and public API edits to user data
     * (copy/move into, delete-from, set-class-in, restore, undo/redo).
     * Bulk loaders such as `set_annotations` still write.
     */
    public is_read_only(): boolean {
        return this.read_only === true;
    }

    /**
     * User input may not edit the subtask: read-only, or under deprecated focus
     * (where only Restore applies). Public API methods check `is_read_only` only.
     */
    public is_edit_locked(): boolean {
        return this.is_read_only() || this.focus_deprecated === true;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public static from_json(subtask_key: string, subtask_json: Record<string, any>): ULabelSubtask {
        const ret = new ULabelSubtask(
            subtask_json["display_name"],
            subtask_json["classes"],
            subtask_json["allowed_modes"],
            subtask_json["resume_from"],
            subtask_json["task_meta"],
            subtask_json["annotation_meta"],
        );
        ret.read_only = ("read_only" in subtask_json) && (subtask_json["read_only"] === true);
        ret.focus_active_class = subtask_json["focus_active_class"] === true;
        ret.focus_edited = subtask_json["focus_edited"] === true;
        ret.focus_deprecated = subtask_json["focus_deprecated"] === true;
        ret.single_nonspatial_annotation = subtask_json["single_nonspatial_annotation"] === true;
        if ("inactive_opacity" in subtask_json && typeof subtask_json["inactive_opacity"] == "number") {
            ret.inactive_opacity = Math.min(Math.max(subtask_json["inactive_opacity"], 0.0), 1.0);
        }
        return ret;
    }
}
// export type ULabelSubtasks = { [key: string]: ULabelSubtask };
