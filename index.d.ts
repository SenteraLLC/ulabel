import { ULabelAnnotation } from "./src/annotation";
import { AllowedToolboxItem, Configuration } from "./src/configuration";
import { FilterDistanceOverlay } from "./src/overlays";
import type { ULabelMask, ULabelMaskPayload } from "./src/mask_utils";
import { ULabelSubtask } from "./src/subtask";
import { Toolbox, AnnotationResizeItem } from "./src/toolbox";

export { ULabelAnnotation, AllowedToolboxItem, Configuration, FilterDistanceOverlay, ULabelSubtask, Toolbox, AnnotationResizeItem };

export type DistanceFromPolyline = {
    distance: number;
    polyline_id?: string;
};

/**
 * Stores the current "distance from line" filter values, or the distance of a point to the closest lines.
 * The key is the class id of the polyline. "closest_row" is a special key that stores the distance to the closest line.
 */
export type DistanceFromPolylineClasses = {
    closest_row: DistanceFromPolyline;
    [key: string]: DistanceFromPolyline;
};

export type AbstractPoint = {
    x: number;
    y: number;
    z?: number;
};

export type Offset = {
    id: string;
    diffX: number;
    diffY: number;
    diffZ?: number;
};

/**
 * Valid keys for the DeprecatedBy type
 */
export type ValidDeprecatedBy = "human" | "confidence_filter" | "distance_from_row" | "confidence_slider";

export type DeprecatedBy = {
    human?: boolean;
    confidence_filter?: boolean;
    distance_from_row?: boolean;
    confidence_slider?: boolean;
};

/**
 * Info needed to filter distance from row without accessing the dom.
 * Primarily exists so that points can be filtered before the page loads.
 */
export type FilterDistanceOverride = {
    distances: DistanceFromPolylineClasses;
    multi_class_mode: boolean;
    should_redraw: boolean;
    show_overlay: boolean;
};

/** Where an `add_overlay_canvas()` canvas stacks relative to the image frames and subtask canvases. */
export type OverlayLayer = "below_annotations" | "above_annotations";

export type DistanceOverlayInfo = {
    multi_class_mode: boolean;
    zoom_val: number;
    offset?: Offset;
};

export type ClassDefinition = {
    name: string;
    id: number;
    color: string;
    keybind: string | null;
    /**
     * Spatial types this class may be drawn as, narrowing the subtask's
     * `allowed_modes`. Undefined or null inherits the subtask's list.
     */
    allowed_modes?: ULabelSpatialType[] | null;
};

export type SliderInfo = {
    default_value: string; // Whole number
    id: string;
    // TODO (joshua-dean): decide if this type can be narrowed
    slider_event: (slider_val: number | string) => void;

    class?: string;
    label_units?: string;
    main_label?: string; // A label that displays above the slider
    min?: string; // Whole number
    max?: string; // Whole number
    step?: string; // Whole number
};

export type RecolorActiveConfig = {
    gradient_turned_on: boolean;
};

/**
 * Config object for the ImageFilters ToolboxItem.
 */
export type ImageFiltersConfig = {
    default_values?: {
        brightness?: number;
        contrast?: number;
        hueRotate?: number;
        invert?: number;
        saturate?: number;
    };
};

/**
 * Config object for the FilterPointDistanceFromRow ToolboxItem.
 */
export type FilterDistanceConfig = {
    name?: string;
    component_name?: string;
    filter_min?: number;
    filter_max?: number;
    default_values?: DistanceFromPolylineClasses;
    step_value?: number;
    multi_class_mode?: boolean;
    disable_multi_class_mode?: boolean;
    filter_on_load?: boolean;
    show_options?: boolean;
    show_overlay?: boolean;
    toggle_overlay_keybind?: string;
    filter_during_polyline_move?: boolean;
};

/**
 * Stores the current confidence slider threshold values (percentages, 0-100).
 * The key is the class id. "all" is a special key that stores the threshold applied to
 * all annotations in single-class mode.
 */
export type ConfidenceSliderClasses = {
    all: number;
    [key: string]: number;
};

/**
 * Controls how the ConfidenceSlider ToolboxItem filters by class:
 * - "toggle": a checkbox lets the user switch between the single "all" slider and per-class sliders
 * - "all-only": only a single global slider (keyed "all") is shown, filtering every targeted annotation
 * - "class-only": only per-class sliders are shown
 */
export type ConfidenceSliderClassFilterMode = "toggle" | "all-only" | "class-only";

/**
 * Config object for the ConfidenceSlider ToolboxItem.
 */
export type ConfidenceSliderConfig = {
    name?: string;
    filter_min?: number;
    filter_max?: number;
    default_values?: ConfidenceSliderClasses;
    step_value?: number;
    class_filter_mode?: ConfidenceSliderClassFilterMode;
    filter_on_load?: boolean;
    // The spatial types to filter. Defaults to all confidence-filterable spatial types.
    target_spatial_types?: ULabelSpatialType[];
    // The class ids to create sliders for in class-only/toggle mode. Defaults to all class ids.
    target_class_ids?: number[];
    keybinds?: {
        increment: string;
        decrement: string;
    };
};

/**
 * Config object for the ClassCounter ToolboxItem.
 */
export type ClassCounterConfig = {
    /** Which subtasks to count. "current" follows the active subtask. Default "current". */
    subtasks?: string[] | "current";
    /**
     * How counts are laid out. "current" keeps the plain per-class list,
     * "grouped" adds a heading per counted subtask, "flat" merges shared class
     * ids across subtasks into one summed list. Default "current".
     */
    layout?: "current" | "grouped" | "flat";
};

export type ULabelSubmitButton = {
    name: string;
    hook: (submit_data: ULabelSubmitData) => void;
    color?: string;
    /**
     * Whether or not the button should call `set_saved(true)`
     * on the ULabel object when clicked. Defaults to false.
     */
    set_saved?: boolean;
    size_factor?: number;
    row_number?: number;
    /**
     * Subtask keys to include in `submit_data.annotations`.
     * Defaults to every subtask.
     */
    subtasks?: string[];
    /**
     * When true, each subtask's list holds only annotations that differ from
     * what the host loaded (`resume_from` / `set_annotations`): created
     * in-session and not deprecated, or loaded and since edited (including
     * deletion). Detected via `last_edited_at`; undo restores the loaded
     * stamp, and filter-driven deprecation is not an edit. Each included
     * annotation carries `edit_type: "created" | "deleted" | "modified"`.
     * Defaults to false.
     */
    edits_only?: boolean;
};

export type ULabelAnnotations = { [key: string]: ULabelAnnotation[] };

export type ULabelSubmitData = {
    annotations: ULabelAnnotations;
    task_meta: object | null;
};
export type ULabelSubmitHandler = (submitData: ULabelSubmitData) => void;

/**
 * @link https://github.com/SenteraLLC/ulabel/blob/main/api_spec.md#subtasks
 */
export type ULabelSpatialType = "contour" | "polygon" | "polyline" | "bbox" | "tbar" | "bbox3" | "whole-image" | "global" | "point" | "bitmask";

// A 2D spatial payload is a list of 2D points
export type ULabelSpatialPayload = [number, number][];

// A Complex spatial payload is a list of ULableSpatialPayloads
export type ULabelComplexSpatialPayload = ULabelSpatialPayload[];

export type ULabelClassificationPayload = {
    class_id: number;
    confidence: number;
};

export type ULabelContainingBox = {
    tlx: number;
    tly: number;
    brx: number;
    bry: number;
    tlz: number;
    brz: number;
};

export type InitialCrop = {
    top: number;
    left: number;
    height: number;
    width: number;
};

export type ImageData = {
    spacing: {
        x: number;
        y: number;
        z: number;
        units: string;
    };
    frames: string[];
};

export type AnnoScalingMode = "fixed" | "inverse-zoom" | "match-zoom";

// How the brush resolves overlap with other undeprecated bitmask annotations
// when painting. Resolution is deferred to the end of a stroke.
export type BrushOverlapMode = "none" | "exclude" | "overwrite";

/**
 * A mask an annotation offers to merge into bitmasks of another subtask (see `merge_options_meta_key`).
 * `targets` are `annotation_link_meta_key` values naming the bitmasks in `subtask_key` to join; the first
 * target's annotation survives as the union of `mask` and every target, the others are deleted. With no
 * `targets`, the mask is added as a new object, with the class and `copied_from` link Copy to would give it.
 */
export type ULabelMergeOption = {
    /**
     * Identifies one merge operation into `subtask_key`, across all annotations: give distinct operations distinct ids.
     * Options sharing `subtask_key` and `id` apply once in a bulk merge (the first wins), even if their masks differ.
     */
    id: string;
    /** Context menu text. */
    label: string;
    subtask_key: string;
    /** COCO RLE over the full image. */
    mask: ULabelMaskPayload;
    /**
     * Annotation ids or `annotation_link_meta_key` values of bitmasks in `subtask_key`, on the source's frame; the first survives.
     * Empty adds the mask as a new object. When any listed target is gone, the option no longer applies.
     */
    targets: string[];
};

/** A merge option resolved against the current annotations (see `get_merge_options`). */
export type ULabelMergeOptionInfo = {
    id: string;
    label: string;
    subtask_key: string;
    /** Annotations the merge joins; the first survives. Empty when the merge adds a new object. */
    target_ids: string[];
    /** Other live bitmasks in `subtask_key` the mask overlaps. */
    conflict_ids: string[];
    /** Id of an earlier option of the same annotation that does the same (same target subtask, resolved targets and mask), else null. */
    duplicate_of: string | null;
};

/** An annotation and the id of one of its merge options. */
export type ULabelMergeRequest = { annotation_id: string; option_id: string };

export type ULabelActionType = "create_nonspatial_annotation" |
    "create_annotation" |
    "paste_annotation" |
    "move_annotation" |
    "delete_counterparts" |
    "set_counterparts_class" |
    "apply_merge_option" |
    "begin_annotation" |
    "continue_annotation" |
    "finish_annotation" |
    "begin_edit" |
    "continue_edit" |
    "finish_edit" |
    "begin_move" |
    "continue_move" |
    "finish_move" |
    "cancel_annotation" |
    "delete_annotation" |
    "restore_annotation" |
    "delete_vertex" |
    "delete_annotations_in_polygon" |
    "start_complex_polygon" |
    "merge_polygon_complex_layer" |
    "simplify_polygon_complex_layer" |
    "begin_brush" |
    "continue_brush" |
    "continue_bitmask" |
    "bitmask_stroke" |
    "finish_modify_annotation" |
    "assign_annotation_id" |
    "edit_text_payload";

// An annotation, possibly in another subtask, that an action also edits
export type ULabelActionAffected = {
    annotation_id: string;
    subtask_key: string;
};

// Payload of `on_annotation_change`: one recorded, undone, or redone action
export type ULabelAnnotationChange = {
    // Subtask whose action stream holds the action
    subtask_key: string;
    annotation_id: string | null;
    act_type: ULabelActionType;
    kind: "do" | "undo" | "redo";
    // Other annotations the action edited (paste/move target copy, bitmask overlap)
    affected: ULabelActionAffected[];
    // `assign_annotation_id` only: what the annotation had immediately before this event
    previous_classification_payloads: ULabelClassificationPayload[] | null;
    // Undo/redo only: the read-only subtask it was issued from, when routed to this writable one
    from_subtask_key: string | null;
};

// Clipboard payload written by copy/cut and read by paste (also as JSON on the system clipboard)
export type ULabelClipboardEnvelope = {
    ulabel_annotation: 1;
    // Unique per copy/cut; tells a repeat paste of one copy from a newer copy of the same annotation
    copy_id: string;
    // Epoch ms of the copy; when the system and in-memory clipboards hold different copies, the newer one is pasted
    copied_at?: number;
    image_width: number;
    image_height: number;
    source_subtask_key: string;
    // Name of the source class, so a target without the same class id can match by name
    source_class_name?: string | null;
    annotation: ULabelAnnotation;
    // Pastes of this envelope so far, per target subtask; repeats are offset further
    paste_counts?: Record<string, number>;
};

// One annotation in a multi clipboard envelope
export type ULabelClipboardItem = {
    annotation: ULabelAnnotation;
    // Name of its source class, so a target without the same class id can match by name
    source_class_name?: string | null;
};

// Clipboard payload for several annotations (a copied/cut selection); fields as in `ULabelClipboardEnvelope`
export type ULabelMultiClipboardEnvelope = {
    ulabel_annotation: 2;
    copy_id: string;
    copied_at?: number;
    image_width: number;
    image_height: number;
    source_subtask_key: string;
    annotations: ULabelClipboardItem[];
    paste_counts?: Record<string, number>;
};

export type ULabelActionRaw = {
    act_type: ULabelActionType;
    annotation_id: string | null;
    // Null for frame-independent (3D-mode) annotations
    frame: number | null;
    redo_payload: object;
    undo_payload: object;
    affected?: ULabelActionAffected[];
    // Override the recorded pre-action edit info (used when collapsing actions)
    prev_timestamp?: string | null;
    prev_user?: string;
    // Stamp the touched annotations with this instead of now/username (restore)
    stamp_override?: { at: string; by: string };
};

export type ULabelAction = {
    act_type: ULabelActionType;
    annotation_id: string | null;
    frame: number | null;
    redo_payload: string; // Stringified object
    undo_payload: string; // Stringified object
    prev_timestamp: string;
    prev_user: string;
    affected?: ULabelActionAffected[];
    // Parallel to `affected`: their edit info before the action
    affected_prev?: { prev_timestamp: string; prev_user: string }[];
    // The edit stamp this action wrote to the annotations it touched
    stamped_at?: string;
    // Subtask the user was in when the action was triggered (or last redone)
    origin_subtask_key?: string;
    is_internal_undo?: boolean;
    // Shared by every action of one bulk operation; undo/redo treat them as one step
    batch_id?: string;
};

export type ULabelActionCandidate = {
    annid: string;
    /**
     * Access string, referring to the point with a spatial payload being edited.
     * The type varies on the type of spatial payload.
     */
    access: string | number | [number, number];
    distance: number;
    point: [number, number]; // Mouse location
    spatial_type: ULabelSpatialType;
    offset?: Offset; // Optional offset for move actions
    is_vertex?: boolean; // True if hovering over an actual vertex, false if hovering over a segment
    containing?: boolean; // True if the cursor is inside the annotation's real boundary, not just near its box
};

export type ULabelSubtasks = { [key: string]: ULabelSubtask };

export type ULabelConstructorArgs = {
    container_id: string;
    image_data: string | string[];
    username: string;
    submit_buttons: ULabelSubmitButton[];
    subtasks: ULabelSubtasks;
    task_meta?: object;
    annotation_meta?: object;
    px_per_px?: number;
    initial_crop?: InitialCrop;
    initial_line_size?: number;
    instructions_url?: string;
    toolbox_order?: AllowedToolboxItem[];
    auto_destroy_on_detach?: boolean;
    class_counter_toolbox_item?: ClassCounterConfig;
    /** Let bitmask brush overlap resolution reach masks in other subtasks. Default false. */
    brush_overlap_across_subtasks?: boolean;
    /** Left-drag inside a spatial annotation's body moves it; Alt+drag draws instead. Default true. */
    allow_body_move?: boolean;
    /** Open the class pie on a paste whose source class has no id/name match in the target. Default true; false takes the target's active class. */
    paste_class_choice?: boolean;
    /** Make the target the current subtask after a copy/move, `delete_counterparts`, `set_counterparts_class` or `apply_merge_options`, and the writable subtask on undo/redo from a read-only one. Default false. */
    paste_switch_to_target?: boolean;
    /** `annotation_meta` key whose value (string or string[]) links annotations across subtasks; any shared value links. Copies drop it. Default null. */
    annotation_link_meta_key?: string | null;
    /** Context menu hides Copy to / Move to for subtasks that already hold a counterpart (instead of confirming). Default false. */
    hide_copy_to_linked?: boolean;
    /**
     * `annotation_meta` key whose non-empty string value names the class an annotation gives its
     * counterparts (Set class in) and copies (Copy to / Move to, paste), replacing the source class
     * id/name match. No class of that name: Set class in leaves the counterpart alone; a copy falls
     * back as when nothing matches. Annotations without it, and copies/pastes back into the source subtask,
     * use the id/name match. Copies drop it. Default null.
     */
    counterpart_class_meta_key?: string | null;
    /**
     * `annotation_meta` key whose value is an array of `ULabelMergeOption`s: masks the annotation offers to merge
     * into bitmasks in another subtask (context menu items, `get_merge_options`, `apply_merge_options`). Copies drop it. Default null.
     */
    merge_options_meta_key?: string | null;
    /** Classes the hover confidence card lists: the top class plus up to N - 1 runner-ups with non-zero confidence. Default 1. */
    confidence_card_classes?: number;
    /**
     * Callback returning extra lines for the hover confidence card, shown as plain text below the
     * confidences. Return a string (one line), an array of strings (one line each, max 5), or null for none.
     * Called once per hovered annotation and again after it changes; treat `annotation` as read-only.
     * Must be synchronous. Errors are logged and show no extra text. Default null.
     */
    hover_card_text?: ((annotation: ULabelAnnotation, subtask_key: string) => string | string[] | null) | null;
    /** Corner of the image holding the whole-image/global annotation chips. Default "top-right". */
    nonspatial_panel_position?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
    nonspatial_notes?: boolean;
    nonspatial_panel_current_subtask_only?: boolean;
    /** Fired after a subtask's active class changes, from any writer (API, toolbox click, class keybind). */
    on_active_class_change?: (subtask_key: string, class_id: number) => void;
    /** Fired after the current subtask changes, from any writer (API, tab click, switch keybind). */
    on_subtask_change?: (subtask_key: string, old_subtask_key: string) => void;
    /** Fired after a subtask's `focus_active_class` flag changes, from any writer (API, focus keybind). */
    on_focus_active_class_change?: (subtask_key: string, enabled: boolean) => void;
    /** Fired after a subtask's `focus_edited` flag changes, from any writer (API, edit focus keybind, annotation list checkbox). */
    on_focus_edited_change?: (subtask_key: string, enabled: boolean) => void;
    /** Fired after a subtask's `focus_deprecated` flag changes, from any writer (API, toggle keybind, annotation list checkbox). */
    on_focus_deprecated_change?: (subtask_key: string, enabled: boolean) => void;
    /** Fired with the isolated ids after a subtask's isolation changes (`null` when cleared), from any writer (API, list button, context menu, Escape). */
    on_isolate_change?: (subtask_key: string, annotation_ids: string[] | null) => void;
    /** Fired with the selected ids (in annotation order) after a subtask's selection changes, from any writer (API, Ctrl+click, Ctrl+A, Escape, pruning). */
    on_selection_change?: (subtask_key: string, annotation_ids: string[]) => void;
    /** Fired when an undo/redo from a read-only subtask does nothing because the writable subtask's top action was triggered elsewhere. */
    on_undo_redo_blocked?: (kind: "undo" | "redo", subtask_key: string, from_subtask_key: string, origin_subtask_key: string | null) => void;
    /** Fired once per recorded, undone, or redone action that changes committed annotation state. Not fired by `set_annotations`/`set_annotations_batch`/`resume_from`. */
    on_annotation_change?: (change: ULabelAnnotationChange) => void;
    /** Also report `continue_*` (in-progress draw/edit/move/brush) actions to `on_annotation_change`. Default false. */
    on_annotation_change_in_progress?: boolean;
    /** @deprecated Use top-level properties instead. */
    config_data?: object;
};

export class ULabel {
    subtasks: ULabelSubtasks;
    state: {
        // Viewer state
        zoom_val: number;
        // TODO (joshua-dean): See if this can be narrowed.
        // This exists in a few other spots that are technically
        // just mouse events as well
        last_move: JQuery.TriggeredEvent;
        /** Client point of a selection click while the hover outline is held off. */
        hover_suppressed_at: [number, number] | null;
        /**
         * Whether the latest right mousedown landed during an in-progress annotation.
         * The `contextmenu` that follows is skipped, since on Windows it fires after
         * the mouseup has already finished the annotation.
         */
        right_press_in_annotation: boolean;
        current_frame: number;
        // Global annotation state
        current_subtask: string;
        undo_redo_from_subtask: string | null;
        /** Set while a bulk operation records its actions, see `run_action_batch`. */
        action_batch_id: string | null;
        last_brush_stroke: [number, number];
        line_size: number;
        anno_scaling_mode: AnnoScalingMode;
        // Keybind editing state
        is_editing_keybind: boolean;
        // Original keybind storage
        original_config_keybinds?: { [config_key: string]: string };
        original_class_keybinds?: { [class_id: number]: string | null };
        // Render state
        // TODO (joshua-dean): this is never assigned, is it used?
        demo_canvas_context: CanvasRenderingContext2D;
        edited: boolean;
        all_subtasks_vanished: boolean;
        /** Annotation the right-click context menu is open for, if any. */
        context_menu_annid: string | null;
        /** Last copied/cut annotation envelope, see `copy_annotation_to_clipboard`. */
        clipboard: ULabelClipboardEnvelope | ULabelMultiClipboardEnvelope | null;
        /** Last `hover_card_text` result, reused while the same annotation stays hovered. */
        hover_card_text_cache: { annotation: ULabelAnnotation; subtask_key: string; lines: string[] } | null;
    };

    config: Configuration;
    toolbox: Toolbox;
    drag_state: {
        active_key: string | null;
        release_button: number | null;
    } & Record<
        "annotation" | "brush" | "edit" | "pan" | "zoom" | "move" | "right" | "select_box",
        {
            mouse_start: [number, number] | null;
            offset_start: [number, number] | null;
            zoom_val_start: number | null;
        }
    >;

    color_info: { [key: number]: string };
    valid_class_ids: number[];
    toolbox_order?: number[];
    filter_distance_overlay?: FilterDistanceOverlay | null;
    /** @internal */
    overlay_canvases: HTMLCanvasElement[];
    begining_time: number;
    is_init: boolean;
    resize_observers: ResizeObserver[];

    /**
     * @link https://github.com/SenteraLLC/ulabel/blob/main/api_spec.md#ulabel-constructor
     */
    constructor(kwargs: ULabelConstructorArgs);

    /** @deprecated Pass a single kwargs object instead of positional arguments. */
    constructor(
        container_id: string,
        image_data: string | string[],
        username: string,
        submit_buttons: ULabelSubmitButton[],
        subtasks: ULabelSubtasks,
        task_meta?: object,
        annotation_meta?: object,
        px_per_px?: number,
        initial_crop?: InitialCrop,
        initial_line_size?: number,
        instructions_url?: string,
        config_data?: object,
        toolbox_order?: AllowedToolboxItem[],
    );

    /**
     * @link https://github.com/SenteraLLC/ulabel/blob/main/api_spec.md#display-utility-functions
     */
    public version(): string;
    public init(callback: () => void): Promise<void>;
    public after_init(): void;
    public show_initial_crop(): void;
    public show_whole_image(): void;
    public swap_frame_image(new_src: string, frame?: number): Promise<string>;
    /**
     * Returns a pointer-free canvas that ULabel owns, sizes, zoom-syncs, and removes on destroy().
     * Throws before init completes or after destroy().
     */
    public add_overlay_canvas(layer?: OverlayLayer): HTMLCanvasElement;
    /** Detach a canvas from `add_overlay_canvas()` and drop ULabel's reference to it. */
    public remove_overlay_canvas(canvas: HTMLCanvasElement): void;
    public swap_anno_bg_color(new_bg_color: string): string;
    /**
     * Set a class's color and sync every view of it: `color_info`, the
     * id-toolbox swatch, and the id-dialog pies. Pass `redraw = false` when
     * batching several color changes, then redraw once at the end.
     */
    public set_class_color(class_id: number | string, color: string, redraw?: boolean): void;
    /**
     * Recolor several classes as one update, rebuilding the id-dialog pies once
     * for the whole map instead of once per class.
     */
    public set_class_colors(colors_by_class_id: Record<string, string>, redraw?: boolean): void;

    // Subtasks
    public get_current_subtask_key(): string;
    public get_current_subtask(): ULabelSubtask;
    public is_current_subtask_read_only(): boolean;
    /** Whether user input may not edit a subtask: read-only or under deprecated focus. Public API methods are unaffected. */
    public is_subtask_edit_locked(subtask_key?: string | null): boolean;
    public update_edit_lock_display(): void;
    public discard_in_progress_input(): void;
    /** Whether a subtask's annotations are hidden: vanished, or layer opacity 0. Hidden implies non-interactive. */
    public is_subtask_hidden(subtask_key?: string): boolean;
    public readjust_subtask_opacities(): void;
    public set_subtask(st_key: string): void;
    public switch_to_next_subtask(): void;
    /**
     * Set a subtask's active class: id payload, toolbox selection, per-class
     * mode sync, and - on subtasks with `focus_active_class` - the class focus
     * (other classes dim to `defocused_opacity` and drop out of hover/grab,
     * annotation navigation, bulk delete and the annotation list; geometry
     * still sees every annotation). Returns whether the class was accepted.
     */
    public set_active_class(class_id: number, subtask_key?: string | null, redraw?: boolean): boolean;
    /**
     * The last non-delete class selected on a subtask. Delete-mode toggles
     * don't move it, so class focus stays put while deleting.
     */
    public get_selected_class_id(subtask_key?: string | null): number | null;
    public is_annotation_defocused(annotation: ULabelAnnotation, subtask_key: string): boolean;
    /** Turn focus-follows-active-class on or off for a subtask at runtime. */
    public set_focus_active_class(subtask_key: string, enabled: boolean, redraw?: boolean): void;
    /**
     * Turn edit focus on or off for a subtask at runtime: annotations unchanged
     * since load dim to `defocused_opacity` and drop out of input like class focus.
     */
    public set_focus_edited(subtask_key: string, enabled: boolean, redraw?: boolean): void;
    /**
     * Turn deprecated focus on or off for a subtask at runtime: deprecated
     * annotations are drawn and in focus (view-only; restorable from the
     * context menu), live ones dim and drop out of input like class focus.
     */
    public set_focus_deprecated(subtask_key: string, enabled: boolean, redraw?: boolean): void;
    /**
     * Opacity for annotations outside the focused class. 0 skips drawing them
     * entirely, which is cheaper but loses them as visual context.
     */
    public set_defocused_opacity(subtask_key: string, opacity: number, redraw?: boolean): void;
    /**
     * Isolate one annotation in a subtask: every other annotation is hidden
     * from the canvas and from input until cleared with `null`. View-only
     * state (not recorded, does not mark edited). Returns whether the request
     * was accepted (unknown ids, and deprecated ids outside deprecated focus, are rejected).
     */
    public isolate_annotation(annotation_id: string | null, subtask_key?: string | null, redraw?: boolean): boolean;
    /**
     * Isolate several annotations in a subtask, like `isolate_annotation`;
     * `null` or `[]` clears. Rejected as a whole if any id would be rejected.
     */
    public isolate_annotations(annotation_ids: string[] | null, subtask_key?: string | null, redraw?: boolean): boolean;
    /** The isolated annotation ids in a subtask (empty when nothing is isolated). */
    public get_isolated_annotation_ids(subtask_key?: string | null): string[];
    /**
     * Change a subtask's selection, the target of bulk actions. Ids that can't
     * be selected (unknown, deprecated, dimmed or isolated out, non-spatial,
     * 3D, in progress) are ignored. View-only state (not recorded, does not
     * mark edited). Returns the selected ids afterwards.
     */
    public select_annotations(
        annotation_ids: string[],
        how?: "replace" | "add" | "remove" | "toggle",
        subtask_key?: string | null,
    ): string[];
    /** Select every selectable annotation in a subtask. Returns the selected ids. */
    public select_all_annotations(subtask_key?: string | null): string[];
    /** Empty a subtask's selection. */
    public clear_selection(subtask_key?: string | null): void;
    /** The selected annotation ids in a subtask, in annotation order. */
    public get_selected_annotation_ids(subtask_key?: string | null): string[];
    /** @internal Drop selected ids that are no longer selectable; defaults to every subtask. */
    public refresh_selection(subtask_key?: string | null): void;
    /** @internal Abandon an in-progress Ctrl+drag selection box, restoring the prior selection. */
    public cancel_select_box(): boolean;
    /** @internal A bitmask annotation's decoded mask (cached). */
    public get_bitmask(annotation_object: ULabelAnnotation): ULabelMask;
    /** Delete the current subtask's selected annotations as one undo step. Returns whether anything was deleted. */
    public delete_selected_annotations(): boolean;
    /**
     * Copy (or move, with `cut`) several annotations into another subtask at the same coordinates, as one undo step.
     * Annotations the target can't take are skipped. With `choose_class`, one class pie opens on the copies
     * whose source class has no counterpart in the target. Returns the ids of the copies.
     */
    public copy_annotations_to_subtask(
        annotation_ids: string[],
        source_key: string,
        target_key: string,
        cut?: boolean,
        choose_class?: boolean,
    ): string[];
    /**
     * Run `fn` as one bulk operation: its recorded actions share a `batch_id` and undo/redo as one step.
     * Nested calls join the outer batch.
     */
    public run_action_batch<T>(fn: () => T): T;
    /** @internal Centre of the union of the annotations' containing boxes, or null when none has one. */
    public _get_annotations_center(annotation_ids: string[], subtask_key: string): [number, number] | null;
    /**
     * Set a subtask's layer opacity. Also writes `inactive_opacity` so the value
     * survives a subtask switch.
     */
    public set_subtask_opacity(subtask_key: string, opacity: number): void;
    /**
     * Make a subtask read-only or editable at runtime. Making the current
     * subtask read-only completes an active drag and discards other
     * in-progress work as Escape would. Not recorded, does not mark edited.
     */
    public set_subtask_read_only(subtask_key: string, read_only: boolean): void;
    /** The spatial types a class may be drawn as; falls back to the subtask's list. */
    public get_class_allowed_modes(class_id: number, subtask_key?: string | null): ULabelSpatialType[];
    /** Class ids in the current subtask that can take an annotation's spatial type. */
    public _get_compatible_class_ids(annotation?: ULabelAnnotation | null, subtask_key?: string | null): number[];
    /**
     * Open the right-click context menu (Change class / Delete / Details) for an
     * annotation in the current subtask at a viewport position. Returns whether
     * the menu was shown.
     */
    public show_context_menu(annotation_id: string, client_x: number, client_y: number): boolean;
    public hide_context_menu(): void;
    public is_context_menu_open(): boolean;
    /**
     * Hide the mode buttons the active class disallows and switch off a mode it
     * disallows. Delete modes are exempt.
     */
    public sync_annotation_modes_to_active_class(): void;

    // Annotations
    public get_annotations(subtask: string): ULabelAnnotation[];
    /**
     * Replace a subtask's annotations in place. When batching several swaps, pass
     * `skip_toolbox_update = true` on each call and run `refresh_toolbox()` once
     * at the end.
     */
    public set_annotations(annotations: ULabelAnnotation[], subtask: string, skip_toolbox_update?: boolean, show_loader?: boolean): Promise<void>;
    /**
     * Replace several subtasks' annotations as a single update: one loader cycle
     * and one toolbox refresh, so a multi-layer swap doesn't flicker.
     */
    public set_annotations_batch(annotations_by_subtask: Record<string, ULabelAnnotation[]>, show_loader?: boolean): Promise<void>;
    /** Deferred half of a batched `set_annotations` sequence: filter distances + toolbox redraw. */
    public refresh_toolbox(): void;
    public set_saved(saved: boolean): void;
    /** Whether an `edits_only` submit limited to `subtasks` (default all) would send anything. */
    public has_edits(subtasks?: string[] | null): boolean;
    public draw_annotation_from_id(id: string, offset?: Offset, subtask?: string): void;
    public redraw_annotation(annotation_id: string, subtask?: string, offset?: Offset): void;
    public render_bitmask_move(annotation_id: string, subtask: string, offset: Offset): void;
    public redraw_all_annotations(
        subtask?: string,
        offset?: number | null,
        spatial_only?: boolean,
    ): void;
    public redraw_multiple_spatial_annotations(annotation_ids: string[], subtask?: string, offset?: Offset): void;
    public clear_nonspatial_annotation(annotation_id: string): void;
    /** Collapse or expand the whole-image/global annotation chip panel. Persists in local storage. */
    public set_nonspatial_panel_collapsed(collapsed: boolean): void;
    /** Show only the current subtask's whole-image/global chips, or every subtask's. Persists in local storage. */
    public set_nonspatial_panel_current_subtask_only(current_only: boolean): void;
    public show_annotation_mode(
        target_jq?: JQuery<HTMLElement> | null, // TODO (joshua-dean): validate this type
    ): void;
    public update_frame(delta?: number | null, new_frame?: number | null): void;
    public rebuild_containing_box(actid: string, ignore_final?: boolean, subtask?: string): void;
    public update_filter_distance_during_polyline_move(
        annotation_id: string,
        redraw_update_items?: boolean,
        force_filter_all?: boolean,
        offset?: Offset,
    ): void;
    public update_filter_distance(
        annotation_id: string | null,
        redraw_update_items?: boolean,
        force_filter_all?: boolean,
        offset?: Offset,
    ): void;
    public get_keypoint_slider_value(): number | null;
    public get_distance_filter_value(): DistanceFromPolylineClasses | null;
    /**
     * Update the ClassCounter toolbox item's options at runtime.
     *
     * @returns whether the ClassCounter toolbox item was found
     */
    public set_class_counter_options(options: ClassCounterConfig, redraw?: boolean): boolean;
    public get_confidence_slider_value(): ConfidenceSliderClasses | null;
    public fly_to_next_annotation(increment: number, max_zoom?: number): boolean;
    public fly_to_annotation_id(annotation_id: string, subtask_key?: string | null, max_zoom?: number): boolean;
    public fly_to_annotation(annotation: ULabelAnnotation, subtask_key?: string, max_zoom?: number): boolean;
    public fly_to_boxes_if_offscreen(boxes: ULabelContainingBox[]): boolean;

    // Brush
    // TODO (joshua-dean): should these actually be optional?
    public toggle_erase_mode(mouse_event?: JQuery.TriggeredEvent): void;
    public toggle_brush_mode(mouse_event?: JQuery.TriggeredEvent): void;
    public disable_bitmask_brush(): void;
    public load_brush_overlap_mode(): void;
    public get_brush_overlap_mode(): BrushOverlapMode;
    public set_brush_overlap_mode(mode: string): void;
    public toggle_delete_class_id_in_toolbox(): void;
    public change_brush_size(scale_factor: number): void;
    public recolor_brush_circle(): void;
    public destroy_brush_circle(): void;

    // Polygon ender
    public destroy_polygon_ender(polygon_id: string): void;
    public recolor_active_polygon_ender(): void;

    // Listeners
    public remove_listeners(): void;

    // Full teardown: releases bitmask caches, action streams, toolbox refs, and container DOM.
    public destroy(): void;
    // True after destroy() has run; subsequent destroy() calls are no-ops.
    is_destroyed: boolean;
    // The container HTMLElement this instance owns, captured at init. Used by destroy() and
    // the auto-teardown observer to avoid mistaking a same-id replacement for our container.
    _owned_container: HTMLElement | null;
    // Install the auto-teardown MutationObserver; called by init and idempotent.
    _install_auto_destroy_observer(): void;

    // Static functions
    static version(): string;
    static get_time(): string;
    static get_allowed_toolbox_item_enum(): typeof AllowedToolboxItem;
    static get_resize_toolbox_item(): typeof AnnotationResizeItem;
    static process_classes(ulabel_obj: ULabel, arg1: string, subtask_obj: ULabelSubtask): void;
    static build_id_dialogs(ulabel_obj: ULabel): void;

    // Instance init functions
    public create_overlays(): void;

    // nops
    public redraw_demo(): void;

    // Annotation lifecycle
    // TODO (joshua-dean): type for redo_payload
    public begin_annotation(mouse_event: JQuery.TriggeredEvent | null | undefined, annotation_id?: string | null, redo_payload?: object | null): void;
    public continue_annotation(mouse_event: JQuery.TriggeredEvent | null | undefined, is_click?: boolean, annotation_id?: string | null, redo_payload?: object | null): void;
    public delete_annotation(
        annotation_id: string,
        redoing?: boolean,
        should_record_action?: boolean,
        prev_stamp?: { prev_timestamp: string | null; prev_user: string } | null,
    ): void;
    /** Whether Restore applies: deleted by a human only, editable subtask, restorable geometry. */
    public can_restore_annotation(annotation_id: string): boolean;
    /**
     * Undelete a human-deleted annotation in the current subtask. Its edit stamp
     * reverts to before the deletion when the action stream still knows it,
     * else it is stamped now. Returns whether it was restored.
     */
    public restore_annotation(annotation_id: string, redoing?: boolean): boolean;
    public delete_vertex(
        annotation_id: string,
        access_str: string | number | [number, number],
        redoing?: boolean,
        should_record_action?: boolean,
    ): void;
    public cancel_annotation(annotation_id?: string): void;
    public assign_annotation_id(annotation_id?: string, redo_payload?: object): void;
    public create_point_annotation_at_mouse_location(): void;
    public create_annotation(
        spatial_type: ULabelSpatialType,
        spatial_payload: ULabelSpatialPayload,
        unique_id?: string,
        is_redo?: boolean,
    ): void;
    public create_nonspatial_annotation(
        annotation_id?: string, redo_payload?: object,
    ): void;
    /** Whether `annotation` (spatial) may be pasted into a writable subtask with a compatible class. */
    public can_paste_into_subtask(annotation: ULabelAnnotation | object, subtask_key: string): boolean;
    /** Keys of the other subtasks `annotation` can be copied into. */
    public get_copy_target_subtask_keys(annotation: ULabelAnnotation | object, source_key?: string | null): string[];
    /**
     * Compatible target class matching the source class by id, else by `source_class_name`; null when none.
     * `use_meta_override` false ignores `counterpart_class_meta_key` (a paste back into the source subtask). Default true.
     */
    public match_paste_class_id(
        annotation: ULabelAnnotation | object, target_key: string, source_class_name?: string | null, use_meta_override?: boolean,
    ): number | null;
    /** Matched source class (id, then name), else the target's active class, else the first compatible class. */
    public resolve_paste_class_id(
        annotation: ULabelAnnotation | object, target_key: string, source_class_name?: string | null, use_meta_override?: boolean,
    ): number | null;
    /** Name of a class in a subtask, or null. */
    public get_class_name(class_id: number | null, subtask_key: string): string | null;
    /**
     * Insert a copy of `annotation` into `target_key` with a fresh id and stamps.
     * Records a `paste_annotation` action on the target subtask unless `record` is false. Returns the new id, or null.
     * With `source_key`, the copy's `annotation_meta.copied_from` is `{ subtask_key, annotation_id }`.
     * The `annotation_link_meta_key` and `counterpart_class_meta_key` entries are dropped from the copy's `annotation_meta`.
     */
    public paste_annotation(
        annotation: ULabelAnnotation | object,
        target_key: string,
        class_id?: number | null,
        offset?: [number, number],
        record?: boolean,
        source_key?: string | null,
    ): string | null;
    /**
     * Copy (or cut) an annotation from `source_key` into `target_key` at the same coordinates.
     * A cut from the current, writable subtask is one `move_annotation` action on the source's stream.
     * With `choose_class`, several compatible classes and `config.paste_class_choice`, switches to the target and opens the class pie.
     * With `config.paste_switch_to_target`, always switches to the target.
     */
    public copy_annotation_to_subtask(
        annotation_id: string,
        source_key: string,
        target_key: string,
        class_id?: number | null,
        cut?: boolean,
        choose_class?: boolean,
        offset?: [number, number],
    ): string | null;
    /** Copy an annotation into another subtask. Returns the new id, or null when nothing was copied. */
    public copy_annotation(
        annotation_id: string,
        target_subtask_key: string,
        class_id?: number | null,
        source_subtask_key?: string | null,
    ): string | null;
    /**
     * Copy (or cut) the selection, or else the hovered annotation (or `annotation_id`), to the in-memory clipboard;
     * returns the envelope or null. A cut selection is deleted as one undo step.
     */
    public copy_annotation_to_clipboard(
        annotation_id?: string | null,
        cut?: boolean,
    ): ULabelClipboardEnvelope | ULabelMultiClipboardEnvelope | null;
    /** Copy (or cut, as one undo step) annotations of the current subtask to the in-memory clipboard as one multi envelope. */
    public copy_annotations_to_clipboard(annotation_ids: string[], cut?: boolean): ULabelMultiClipboardEnvelope | null;
    /**
     * Paste an envelope (default: the in-memory clipboard) into the current subtask; returns the new id
     * (the new ids for a multi envelope, pasted as one undo step) or null.
     */
    public paste_annotation_from_clipboard(
        envelope?: ULabelClipboardEnvelope | ULabelMultiClipboardEnvelope | null,
    ): string | string[] | null;
    /** Id of an annotation in `target_key` pasted from `annotation_id` in `source_key` and not human-deleted, or null. */
    public find_pasted_copy(annotation_id: string, source_key: string, target_key: string): string | null;
    /** Live spatial annotations in `target_key` linked to the source by `copied_from` (either way) or a shared `annotation_link_meta_key` value. */
    public find_counterparts(annotation_id: string, source_key: string, target_key: string): string[];
    /**
     * Delete the counterparts from a writable `target_key`, or with `erase` (default: source is a bitmask)
     * subtract a bitmask source from its bitmask counterparts.
     * One `delete_counterparts` action on the target's stream. Returns the changed ids.
     * With `config.paste_switch_to_target`, switches to the target when anything changed (unless `switch_to_target` is false).
     */
    public delete_counterparts(
        annotation_id: string,
        source_key: string,
        target_key: string,
        erase?: boolean | null,
        switch_to_target?: boolean,
    ): string[];
    /**
     * Counterparts in `target_key` that can take the source's class (by id, else by name)
     * and don't already have it, mapped to the class id each would take.
     */
    public get_counterpart_class_changes(annotation_id: string, source_key: string, target_key: string): Record<string, number>;
    /**
     * Set the counterparts in a writable `target_key` to the source's class (see `get_counterpart_class_changes`).
     * One `set_counterparts_class` action on the target's stream. Returns the changed ids.
     * With `config.paste_switch_to_target`, switches to the target when anything changed (unless `switch_to_target` is false).
     */
    public set_counterparts_class(annotation_id: string, source_key: string, target_key: string, switch_to_target?: boolean): string[];
    /**
     * The merge options (see `merge_options_meta_key`) an annotation offers that can apply now: the target subtask
     * is another writable subtask and every target names a live bitmask there (with no targets, the subtask can
     * take the annotation as a bitmask copy). `duplicate_of` marks options that repeat an earlier one.
     */
    public get_merge_options(annotation_id: string, source_key?: string | null): ULabelMergeOptionInfo[];
    /**
     * Apply merge options as one undo step per target subtask, each one `apply_merge_option` action on its target subtask's stream:
     * the option's mask and every target join into the first target, and the other targets are deleted.
     * An option with no targets adds the mask as a new object (a `paste_annotation`, class and `copied_from` as Copy to gives them).
     * `overlap` resolves the mask's overlap with other bitmasks there: "none" (default) leaves it,
     * "exclude" drops those pixels from the mask, "overwrite" carves them out of the other bitmasks.
     * A repeated option (same id, or the same target subtask, source frame, resolved targets, new-object class and mask) applies once, and a target merged away earlier in the call is replaced by its survivor.
     * With `config.paste_switch_to_target`, switches to the target when anything changed (unless `switch_to_target` is false).
     * Returns the changed ids.
     */
    public apply_merge_options(
        merges: ULabelMergeRequest[],
        overlap?: BrushOverlapMode,
        source_key?: string | null,
        switch_to_target?: boolean,
    ): string[];
    /** Whether a context-menu copy/move/delete-from/set-class-in makes the target the current subtask. */
    public set_paste_switch_to_target(enabled: boolean): void;
    public get_paste_switch_to_target(): boolean;
    public start_complex_polygon(annotation_id?: string): void;
    public merge_polygon_complex_layer(
        annotation_id: string,
        layer_idx?: number,
        recursive_call?: boolean,
        redoing?: boolean,
        redraw?: boolean,
    ): void;
    public simplify_polygon_complex_layer(
        annotation_id: string,
        active_idx: string,
        redoing?: boolean,
    ): void;
    public delete_annotations_in_polygon(delete_annid: string, redo_payload?: object): void;
    public get_active_class_id(): number;
    public get_active_class_id_idx(): number;

    // Undo
    /** From a read-only subtask, undoes on the sole writable subtask (if exactly one). */
    public undo(): void;
    public run_on_edit_subtask(stack: "stream" | "undone_stack", fn: () => void): void;
    public begin_annotation__undo(annotation_id: string): void;
    public continue_annotation__undo(annotation_id: string): void;
    public finish_annotation__undo(annotation_id: string): void;
    public begin_edit__undo(annotation_id: string, undo_payload: object): void;
    public begin_move__undo(annotation_id: string, undo_payload: object): void;
    public delete_annotation__undo(annotation_id: string): void;
    public restore_annotation__undo(annotation_id: string): void;
    public delete_vertex__undo(annotation_id: string, undo_payload: object): void;
    public cancel_annotation__undo(annotation_id: string, undo_payload: object): void;
    public assign_annotation_id__undo(annotation_id: string, undo_payload: object): void;
    public edit_text_payload(annotation_id: string, new_text: string, redoing?: boolean): void;
    public edit_text_payload__undo(annotation_id: string, undo_payload: object): void;
    public create_annotation__undo(annotation_id: string): void;
    public paste_annotation__undo(annotation_id: string): void;
    public move_annotation__undo(annotation_id: string, undo_payload: object): void;
    public delete_counterparts__undo(undo_payload: object): void;
    public set_counterparts_class__undo(undo_payload: object): void;
    public apply_merge_option__undo(undo_payload: object): void;
    public create_nonspatial_annotation__undo(annotation_id: string): void;
    public start_complex_polygon__undo(annotation_id: string): void;
    public merge_polygon_complex_layer__undo(annotation_id: string, undo_payload: object): void;
    public simplify_polygon_complex_layer__undo(annotation_id: string, undo_payload: object): void;
    public delete_annotations_in_polygon__undo(undo_payload: object): void;
    public begin_brush__undo(annotation_id: string, undo_payload: object): void;
    public bitmask_stroke__undo(annotation_id: string, undo_payload: object): void;
    public finish_modify_annotation__undo(annotation_id: string, undo_payload: object): void;

    // Redo
    /** From a read-only subtask, redoes on the sole writable subtask (if exactly one). */
    public redo(): void;
    public finish_annotation__redo(annotation_id: string): void;
    public bitmask_stroke__redo(annotation_id: string, redo_payload: object): void;
    public edit_text_payload__redo(annotation_id: string, redo_payload: object): void;
    public begin_edit__redo(annotation_id: string, redo_payload: object): void;
    public begin_move__redo(annotation_id: string, redo_payload: object): void;
    public delete_annotation__redo(annotation_id: string): void;
    public restore_annotation__redo(annotation_id: string): void;
    public delete_vertex__redo(annotation_id: string, redo_payload: object): void;
    public create_annotation__redo(annotation_id: string, redo_payload: object): void;
    public paste_annotation__redo(annotation_id: string, redo_payload: object): void;
    public move_annotation__redo(annotation_id: string, redo_payload: object): void;
    public delete_counterparts__redo(annotation_id: string, redo_payload: object): void;
    public set_counterparts_class__redo(annotation_id: string, redo_payload: object): void;
    public apply_merge_option__redo(annotation_id: string, redo_payload: object): void;
    public finish_modify_annotation__redo(annotation_id: string, redo_payload: object): void;

    // Mouse event handlers
    public handle_mouse_down(mouse_event: JQuery.TriggeredEvent): void;
    public handle_mouse_move(mouse_event: JQuery.TriggeredEvent): void;
    public handle_mouse_up(mouse_event: JQuery.TriggeredEvent): void;
    public handle_aux_click(mouse_event: JQuery.TriggeredEvent): void;
    public handle_wheel(wheel_event: WheelEvent): void;
    public start_drag(
        drag_key: string,
        release_button: string,
        mouse_event: JQuery.TriggeredEvent,
    ): void;
    public end_drag(mouse_event: JQuery.TriggeredEvent): void;
    public drag_repan(mouse_event: JQuery.TriggeredEvent): void;
    public drag_rezoom(mouse_event: JQuery.TriggeredEvent): void;

    // "Mouse event interpreters"
    /** @internal Page coordinates of the annbox's content origin, where the image starts. */
    public get_annbox_content_origin(): { left: number; top: number };
    /** @internal Ratio of the displayed image width to its pixel width. */
    public get_empirical_scale(): number;
    public get_global_mouse_x(mouse_event: JQuery.TriggeredEvent): number;
    public get_global_mouse_y(mouse_event: JQuery.TriggeredEvent): number;

    // Edit suggestions
    public suggest_edits(
        mouse_event?: JQuery.TriggeredEvent | null,
        nonspatial_id?: string | null,
    ): void;
    public show_global_edit_suggestion(
        annid: string,
        offset?: Offset | null,
        nonspatial_id?: string | null,
    ): void;
    public hide_global_edit_suggestion(): void;
    public hide_edit_suggestion(): void;
    public hide_and_clear_action_candidates(): void;
    /** @internal Hide the hover outline after a selection click until the mouse moves. */
    public suppress_hover_until_move(mouse_event: JQuery.TriggeredEvent | MouseEvent): void;
    /** @internal End hover suppression once the mouse is past the click tolerance; true if it ended. */
    public release_hover_suppression(mouse_event: JQuery.TriggeredEvent | MouseEvent): boolean;

    // Edit utils
    public get_with_access_string(
        annid: string,
        access_str: string,
        as_though_pre_splice: boolean,
    ): unknown;

    // Drawing
    public rezoom(
        foc_x?: number,
        foc_y?: number,
        abs?: boolean,
    ): void;
    public set_zoom_val(zoom_val: number): void;
    public viewport_to_annbox_local(
        client_x: number,
        client_y: number,
    ): { x: number; y: number };
    public reposition_dialogs(): void;
    public handle_toolbox_overflow(): void;

    // ID Dialog
    public set_id_dialog_payload_nopin(
        class_ind: number,
        dist_prop: number
    ): void;
    public update_id_dialog_display(
        front?: boolean,
    ): void;
    public handle_id_dialog_hover(
        mouse_event: JQuery.TriggeredEvent,
        pos_evt?: {
            class_ind: number;
            dist_prop: number;
        },
    ): void;
    /** Show `name` in the centre of the current subtask's class pie (`front` for the nonspatial pie). */
    public set_id_dialog_class_name(name: string, front?: boolean): void;
    /** Lines from `config.hover_card_text` for an annotation, cached until the hovered annotation changes. */
    public get_hover_card_text_lines(annotation: ULabelAnnotation, subtask_key: string): string[];
    /** Drop the cached `hover_card_text` result so the next hover calls the callback again. */
    public clear_hover_card_text_cache(): void;
    public handle_id_dialog_click(
        mouse_event: JQuery.TriggeredEvent,
        annotation_id?: string,
        new_class_idx?: number,
    ): void;
    public show_id_dialog(
        gbx: number,
        gby: number,
        active_ann: string, // annotation id
        nonspatial?: boolean,
        // Further annotations a pick also applies to (each that can take the class), as one undo step
        batch_ids?: string[],
    ): void;
    public hide_id_dialog(): void;

    // Canvases
    public get_init_canvas_context_id(
        annotation_id: string,
        subtask?: string, // SUBTASK KEY
    ): string;
    /** @internal */
    public destroy_annotation_context(annotation_id: string, subtask?: string | null): void;
    /** @internal Unique id for a new annotation. */
    public make_new_annotation_id(): string;
    /** @internal Shift a bitmask annotation's mask by (dx, dy) image pixels. */
    public translate_bitmask(annotation_object: ULabelAnnotation, dx: number, dy: number): void;
    /** @internal Forget every recorded action about an annotation that no longer exists in a subtask. */
    public remove_recorded_events_for_annotation(annotation_id: string, subtask_key?: string | null): void;
    /** @internal Replace a bitmask annotation's cached mask from an RLE payload (empty when null). */
    public set_bitmask_from_rle(annotation_object: ULabelAnnotation, rle: ULabelMaskPayload | null): void;
    /** @internal Recompute a bitmask annotation's containing box from its mask. */
    public rebuild_bitmask_containing_box(annotation_object: ULabelAnnotation): void;
    /** @internal Drop an annotation from a subtask's isolation when it was deprecated outside delete_annotation. */
    public release_isolation_if_deprecated(annotation_id: string, subtask_key?: string | null): void;
    /** @internal Drop an annotation from a subtask's isolation; the last one leaving shows all again. */
    public release_isolated_annotation(annotation_id: string, subtask_key?: string | null, redraw?: boolean): void;
}

declare global {
    interface String {
        replaceLowerConcat(before: string, after: string, concat_string?: string): string;
    }
}

export default ULabel;
