// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- required for consumer type resolution
/// <reference path="./ambient.d.ts" />
// Import turf functions individually: the @turf/turf umbrella package pulls in
// every turf module (jsts, d3-geo, topojson, ...) and roughly doubles the bundle.
import booleanOverlap from "@turf/boolean-overlap";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import booleanWithin from "@turf/boolean-within";
import difference from "@turf/difference";
import * as turf_helpers from "@turf/helpers";
import intersect from "@turf/intersect";
import length from "@turf/length";
import lineSplit from "@turf/line-split";
import simplify from "@turf/simplify";
import union from "@turf/union";
import * as polygonClipping from "polygon-clipping";
import type { ULabelContainingBox } from "../index";

const turf = {
    booleanOverlap,
    booleanPointInPolygon,
    booleanWithin,
    difference,
    featureCollection: turf_helpers.featureCollection,
    intersect,
    length,
    lineSplit,
    lineString: turf_helpers.lineString,
    point: turf_helpers.point,
    polygon: turf_helpers.polygon,
    simplify,
    union,
};

export type Point2D = [number, number];
export type Point3D = [number, number, number];
export type LineSegment2D = [Point2D, Point2D];
export type ULabelSpatialPayload2D = Point2D[];
export type ULabelSpatialPayload3D = Point3D[];
export type PointAccessObject = {
    access: string | number | null; // Access string or number that acts as the index of the point in the original spatial payload
    distance: number | null;
    point: Point2D | null;
    segment?: number; // Index of the segment's first point, when segments are searched
};
export type LineEquation = {
    a: number;
    b: number;
    c: number;
};

export class GeometricUtils {
    // Tolerance in px for simplifying turf shapes
    public static TURF_SIMPLIFY_TOLERANCE_PX: number = 2;

    public static l2_norm(pt1: Point2D, pt2: Point2D): number {
        const ndim: number = pt1.length;
        let sq: number = 0;
        for (let i: number = 0; i < ndim; i++) {
            sq += (pt1[i] - pt2[i]) * (pt1[i] - pt2[i]);
        }
        return Math.sqrt(sq);
    }

    // Get the point at a certain proportion of the segment between two points in a polygon
    public static interpolate_poly_segment(
        pts: ULabelSpatialPayload2D,
        i: number,
        prop: number,
    ): Point2D {
        const pt1: Point2D = pts[i % pts.length];
        const pt2: Point2D = pts[(i + 1) % pts.length];
        return [
            pt1[0] * (1.0 - prop) + pt2[0] * prop,
            pt1[1] * (1.0 - prop) + pt2[1] * prop,
        ];
    }

    /**
     * Clamp a point to the image boundaries.
     * Ensures the point lies within [0, width) and [0, height).
     * @param pt [x, y] point
     * @param width image width
     * @param height image height
     * @returns [x, y] clamped point
     */
    public static clamp_point_to_image(pt: Point2D, width: number, height: number): Point2D {
        const x = Math.max(0, Math.min(pt[0], width));
        const y = Math.max(0, Math.min(pt[1], height));
        return [x, y];
    }

    /**
     * Check if a point is within the image bounds.
     * @param pt [x, y] point
     * @param width image width
     * @param height image height
     * @returns true if the point is within the image bounds, false otherwise
     */
    public static point_is_within_image_bounds(pt: Point2D, width: number, height: number): boolean {
        return (pt[0] >= 0 && pt[0] < width && pt[1] >= 0 && pt[1] < height);
    }

    // Check if two points are equal
    public static points_are_equal(pt1: Point2D, pt2: Point2D): boolean {
        return (pt1[0] === pt2[0]) && (pt1[1] === pt2[1]);
    }

    // Given two points, return the line that goes through them in the form of
    //    ax + by + c = 0
    public static get_line_equation_through_points(p1: Point2D, p2: Point2D): LineEquation | null {
        const a: number = (p2[1] - p1[1]);
        const b: number = (p1[0] - p2[0]);

        // If the points are the same, no line can be inferred. Return null
        if ((a === 0) && (b === 0)) return null;

        const c: number = p1[1] * (p2[0] - p1[0]) - p1[0] * (p2[1] - p1[1]);
        return {
            a: a,
            b: b,
            c: c,
        };
    }

    // Given a line segment in the form of ax + by + c = 0 and two endpoints for it,
    //   return the point on the segment that is closest to the reference point, as well
    //   as the distance away
    public static get_nearest_point_on_segment(
        ref_x: number,
        ref_y: number,
        eq: LineEquation | null,
        kp1: Point2D,
        kp2: Point2D,
    ): { dst: number; prop: number } | null {
        // Check to make sure eq exists
        if (eq === null) return null;

        // For convenience
        const a: number = eq["a"];
        const b: number = eq["b"];
        const c: number = eq["c"];

        // Where is that point on the line, exactly?
        const nrx: number = (b * (b * ref_x - a * ref_y) - a * c) / (a * a + b * b);
        const nry: number = (a * (a * ref_y - b * ref_x) - b * c) / (a * a + b * b);

        // Where along the segment is that point?
        let xprop: number = 0.0;
        if (kp2[0] != kp1[0]) {
            xprop = (nrx - kp1[0]) / (kp2[0] - kp1[0]);
        }
        let yprop: number = 0.0;
        if (kp2[1] != kp1[1]) {
            yprop = (nry - kp1[1]) / (kp2[1] - kp1[1]);
        }

        // If the point is at an end of the segment, just return null
        if ((xprop < 0) || (xprop > 1) || (yprop < 0) || (yprop > 1)) {
            return null;
        }

        // Distance from point to line
        const dst: number = Math.abs(a * ref_x + b * ref_y + c) / Math.sqrt(a * a + b * b);

        // Proportion of the length of segment from p1 to the nearest point
        const seg_length: number = Math.sqrt((kp2[0] - kp1[0]) * (kp2[0] - kp1[0]) + (kp2[1] - kp1[1]) * (kp2[1] - kp1[1]));
        const kprop: number = Math.sqrt((nrx - kp1[0]) * (nrx - kp1[0]) + (nry - kp1[1]) * (nry - kp1[1])) / seg_length;

        // Return object with info about the point
        return {
            dst: dst,
            prop: kprop,
        };
    }

    // Check if two line segments are on the same line
    public static line_segments_are_on_same_line(line1: LineSegment2D, line2: LineSegment2D): boolean {
        const eq1: LineEquation | null = GeometricUtils.get_line_equation_through_points(line1[0], line1[1]);
        const eq2: LineEquation | null = GeometricUtils.get_line_equation_through_points(line2[0], line2[1]);
        return (
            (eq1!["a"] === eq2!["a"]) &&
            (eq1!["b"] === eq2!["b"]) &&
            (eq1!["c"] === eq2!["c"])
        );
    }

    // Reduce the number of points in a polyline
    public static turf_simplify_polyline(
        poly: ULabelSpatialPayload2D,
        tolerance: number = GeometricUtils.TURF_SIMPLIFY_TOLERANCE_PX,
    ): ULabelSpatialPayload2D {
        return <ULabelSpatialPayload2D>turf.simplify(
            turf.lineString(poly),
            { tolerance: tolerance },
        ).geometry.coordinates;
    }

    // Subtract a polygon from a polyline
    public static subtract_simple_polygon_from_polyline(
        polyline: ULabelSpatialPayload2D,
        polygon: ULabelSpatialPayload2D,
    ): ULabelSpatialPayload2D {
        const turf_polyline = turf.lineString(polyline);
        const turf_polygon = turf.polygon([polygon]);

        // Use the lineSplit function to split the line at the polygon's vertices
        const split = turf.lineSplit(turf_polyline, turf_polygon);

        if (split.features === undefined || split.features.length === 0) {
            // If there are no splits, the polyline is either completely inside or outside the polygon
            // If the first point of the polyline is inside the polygon, return null
            if (GeometricUtils.point_is_within_simple_polygon(polyline[0], polygon)) {
                return [];
            } else {
                return polyline;
            }
        }

        // Discard the parts of the line that are inside the polygon
        const remaining_splits = turf.featureCollection(
            split.features.filter((feature) => {
                // If the point at the middle of the lineString is inside the polygon, discard it
                const middle_pt_idx = Math.floor(feature.geometry.coordinates.length / 2);
                return !GeometricUtils.point_is_within_simple_polygon(
                    <Point2D>feature.geometry.coordinates[middle_pt_idx],
                    polygon,
                );
            }),
        );

        // Sort the remaining splits by length
        remaining_splits.features.sort((a, b) => {
            return turf.length(b) - turf.length(a);
        });

        // Return the longest remaining split, or empty if all parts were inside the polygon
        if (remaining_splits.features.length === 0) {
            return [];
        }
        return <ULabelSpatialPayload2D>remaining_splits.features[0].geometry.coordinates;
    }

    // Merge parts of poly2 into poly1 if possible by finding their intersection.
    // Returns a new poly1 and poly2, or null on failure.
    public static merge_polygons_at_intersection(
        poly1: ULabelSpatialPayload2D,
        poly2: ULabelSpatialPayload2D,
    ): ULabelSpatialPayload2D[] | null {
        // Find the intersection, if it exists
        const intersection: ULabelSpatialPayload2D | null = GeometricUtils.get_polygon_intersection_single(poly1, poly2);
        // If there's no intersection, return null
        if (intersection === null) {
            return null;
        }
        // If there is an intersection, add the non-intersecting parts of poly2 to poly1
        try {
            const non_intersection = polygonClipping.difference([poly2], [intersection]);
            const new_poly = polygonClipping.union([poly1], non_intersection);
            return [new_poly[0][0], intersection];
        } catch (e) {
            console.warn("Failed to merge polygons at intersection: ", e);
            return null;
        }
    }

    // Merge two simple polygons into one. Result is a complex polygon ULabelSpatialPayload2D[], with any holes preserved.
    public static merge_polygons(
        complex_poly1: ULabelSpatialPayload2D[],
        complex_poly2: ULabelSpatialPayload2D[],
    ): ULabelSpatialPayload2D[] {
        let ret: ULabelSpatialPayload2D[] = [];
        complex_poly1 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly1);
        complex_poly2 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly2);
        ret = <ULabelSpatialPayload2D[]>turf.union(
            turf.polygon(complex_poly1),
            turf.polygon(complex_poly2),
        )!.geometry.coordinates;
        // When the two polygons have no intersection, turf.union returns a quad nested list instead of a triple nested list
        // So we can just return complex_poly1
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((ret as any)[0][0][0][0] === undefined) {
            return GeometricUtils.turf_simplify_complex_polygon(ret);
        } else {
            return complex_poly1;
        }
    }

    // Subtract poly2 from poly1. Result is a complex polygon ULabelSpatialPayload2D[], with any holes preserved.
    public static subtract_polygons(
        complex_poly1: ULabelSpatialPayload2D[],
        complex_poly2: ULabelSpatialPayload2D[],
    ): ULabelSpatialPayload2D[] | null {
        let ret: ULabelSpatialPayload2D[];
        complex_poly1 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly1);
        complex_poly2 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly2);

        const temp = turf.difference(
            turf.polygon(complex_poly1),
            turf.polygon(complex_poly2),
        );
        // when temp is null, return
        if (temp === null) {
            return null;
        }
        const temp_coords = <ULabelSpatialPayload2D[]>temp.geometry.coordinates;

        // When turf.difference creates a fill, it adds it as a new polygon, ie [complex_poly, fill] instead of just complex_poly
        // so we need to append the fill to the complex_poly and return that when turf returns a quad nested list instead of a triple nested list
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((temp_coords as any)[0][0][0][0] === undefined) {
            ret = temp_coords;
        } else {
            // TODO (joshua-dean): See if this casting can be better
            ret = <ULabelSpatialPayload2D[]><unknown> temp_coords[0].concat(temp_coords[1]);
        }
        return GeometricUtils.turf_simplify_complex_polygon(ret);
    }

    // Make sure each layer of a complex polygon is valid, ie that it starts and ends at the same point
    // turf likes the first and last point to reference the same point array in memory
    public static ensure_valid_turf_complex_polygon(
        complex_poly: ULabelSpatialPayload2D[],
    ): ULabelSpatialPayload2D[] {
        for (const layer of complex_poly) {
            layer[layer.length - 1] = layer[0];
        }
        return complex_poly;
    }

    // Return the point on a polygon that's closest to a reference along with its distance
    public static get_nearest_point_on_polygon(
        ref_x: number,
        ref_y: number,
        spatial_payload: ULabelSpatialPayload2D,
        dstmax: number = Infinity,
        include_segments: boolean = false,
    ): PointAccessObject {
        const poly_pts: ULabelSpatialPayload2D = spatial_payload;

        // Initialize return value to null object
        const ret: PointAccessObject = {
            access: null,
            distance: null,
            point: null,
        };
        if (!include_segments) {
            // Look through polygon points one by one
            //    no need to look at last, it's the same as first
            for (let kpi: number = 0; kpi < poly_pts.length; kpi++) {
                const kp: Point2D = poly_pts[kpi];
                // Distance is measured with l2 norm
                const kpdst: number = Math.sqrt(Math.pow(kp[0] - ref_x, 2) + Math.pow(kp[1] - ref_y, 2));
                // If this a minimum distance so far, store it
                if (ret["distance"] === null || kpdst < ret["distance"]) {
                    ret["access"] = kpi;
                    ret["distance"] = kpdst;
                    ret["point"] = poly_pts[kpi];
                }
            }
            return ret;
        } else {
            for (let kpi: number = 0; kpi < poly_pts.length - 1; kpi++) {
                const kp1: Point2D = poly_pts[kpi];
                const kp2: Point2D = poly_pts[kpi + 1];
                const eq: { a: number; b: number; c: number } | null = GeometricUtils.get_line_equation_through_points(kp1, kp2);
                const nr: { dst: number; prop: number } | null = GeometricUtils.get_nearest_point_on_segment(ref_x, ref_y, eq, kp1, kp2);
                if ((nr != null) && (nr["dst"] < dstmax) && (ret["distance"] === null || nr["dst"] < ret["distance"])) {
                    ret["access"] = "" + (kpi + nr["prop"]);
                    ret["distance"] = nr["dst"];
                    ret["point"] = GeometricUtils.interpolate_poly_segment(poly_pts, kpi, nr["prop"]);
                    ret["segment"] = kpi;
                }
            }
            return ret;
        }
    }

    // Return the intersection of two polygons
    public static get_polygon_intersection_single(
        poly1: ULabelSpatialPayload2D,
        poly2: ULabelSpatialPayload2D,
    ): ULabelSpatialPayload2D | null {
        // Convert to turf polygons
        try {
            const poly1_turf = turf.polygon([poly1]);
            const poly2_turf = turf.polygon([poly2]);

            // Find intersection
            const intersection = turf.intersect(poly1_turf, poly2_turf);
            if (intersection === null) {
                return null;
            } else {
                // Convert back to ULabelSpatialPayload2D
                return <ULabelSpatialPayload2D>intersection.geometry.coordinates[0];
            }
            // TODO (joshua-dean): Comply with this rule
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (e) {
            return null;
        }
    }

    public static complex_polygons_intersect(
        complex_poly1: ULabelSpatialPayload2D[],
        complex_poly2: ULabelSpatialPayload2D[],
    ): boolean {
        complex_poly1 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly1);
        complex_poly2 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly2);
        return turf.booleanOverlap(turf.polygon(complex_poly1), turf.polygon(complex_poly2));
    }

    // Check if polygon is closed, i.e. first and last points are the same and there are at least 3 points
    public static is_polygon_closed(poly: ULabelSpatialPayload2D): boolean {
        let ret: boolean = false;
        if (poly.length > 2) {
            try {
                ret = poly[0][0] === poly[poly.length - 1][0] && poly[0][1] === poly[poly.length - 1][1];
            } catch { /* empty */ }
        }
        return ret;
    }

    // Check if two polygons are equal
    public static polygons_are_equal(
        poly1: ULabelSpatialPayload2D,
        poly2: ULabelSpatialPayload2D,
    ): boolean {
        // Check if the polygons have the same number of points
        if (poly1.length !== poly2.length) {
            return false;
        }
        // Check that each point in poly1 is in poly2
        for (let i: number = 0; i < poly1.length; i++) {
            let found: boolean = false;
            for (let j: number = 0; j < poly2.length; j++) {
                if (poly1[i][0] === poly2[j][0] && poly1[i][1] === poly2[j][1]) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                return false;
            }
        }
        return true;
    }

    // Check if two polygons share an edge, ie if they contain an identical line segment
    public static polygons_share_edge(
        poly1: ULabelSpatialPayload2D,
        poly2: ULabelSpatialPayload2D,
    ): boolean {
        for (let i: number = 0; i < poly1.length - 1; i++) {
            const line1: LineSegment2D = [poly1[i], poly1[i + 1]];
            // skip if the points are the same
            if (GeometricUtils.points_are_equal(line1[0], line1[1])) {
                continue;
            }
            for (let j: number = 0; j < poly2.length - 1; j++) {
                const line2: LineSegment2D = [poly2[j], poly2[j + 1]];
                // skip if the points are the same
                if (GeometricUtils.points_are_equal(line2[0], line2[1])) {
                    continue;
                }
                if (GeometricUtils.line_segments_are_on_same_line(line1, line2)) {
                    return true;
                }
            }
        }
        return false;
    }

    // Scale a polygon about a center point, or the centroid if no center is provided
    public static scale_polygon(
        poly: ULabelSpatialPayload2D,
        scale: number,
        center: Point2D | null = null,
    ): ULabelSpatialPayload2D {
        const ret: ULabelSpatialPayload2D = [];
        if (center === null) {
            // use the centroid
            center = GeometricUtils.get_centroid_of_polygon(poly);
        }

        for (let i: number = 0; i < poly.length; i++) {
            const pt: Point2D = poly[i];
            const new_x: number = center[0] + (pt[0] - center[0]) * scale;
            const new_y: number = center[1] + (pt[1] - center[1]) * scale;
            ret.push([new_x, new_y]);
        }
        return ret;
    }

    // Get the centroid of a polygon
    public static get_centroid_of_polygon(poly: ULabelSpatialPayload2D): Point2D {
        let x: number = 0;
        let y: number = 0;
        for (let i: number = 0; i < poly.length; i++) {
            x += poly[i][0];
            y += poly[i][1];
        }
        return [x / poly.length, y / poly.length];
    }

    public static turf_simplify_complex_polygon(
        poly: ULabelSpatialPayload2D[],
        tolerance: number = GeometricUtils.TURF_SIMPLIFY_TOLERANCE_PX,
    ): ULabelSpatialPayload2D[] {
        return <ULabelSpatialPayload2D[]>turf.simplify(
            turf.polygon(poly),
            { tolerance: tolerance },
        ).geometry.coordinates;
    }

    // Check if poly1 is completely within poly2
    public static simple_polygon_is_within_simple_polygon(
        poly1: ULabelSpatialPayload2D,
        poly2: ULabelSpatialPayload2D,
    ): boolean {
        if (GeometricUtils.is_polygon_closed(poly1) && GeometricUtils.is_polygon_closed(poly2)) {
            return turf.booleanWithin(turf.polygon([poly1]), turf.polygon([poly2]));
        } else {
            return false;
        }
    }

    // Check if complex_poly1 is completely within complex_poly2
    public static complex_polygon_is_within_complex_polygon(
        complex_poly1: ULabelSpatialPayload2D[],
        complex_poly2: ULabelSpatialPayload2D[],
    ): boolean {
        complex_poly1 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly1);
        complex_poly2 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly2);
        return turf.booleanWithin(turf.polygon(complex_poly1), turf.polygon(complex_poly2));
    }

    // Check if any hole of complex_poly1 is completely within complex_poly2
    public static any_complex_polygon_hole_is_within_complex_polygon(
        complex_poly1: ULabelSpatialPayload2D[],
        complex_poly2: ULabelSpatialPayload2D[],
    ): boolean {
        complex_poly1 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly1);
        complex_poly2 = GeometricUtils.ensure_valid_turf_complex_polygon(complex_poly2);
        // Start at 1 to skip the outer polygon
        for (let i = 1; i < complex_poly1.length; i++) {
            if (turf.booleanWithin(turf.polygon([complex_poly1[i]]), turf.polygon(complex_poly2))) {
                return true;
            }
        }
        return false;
    }

    // Check if a point is within a polygon
    public static point_is_within_simple_polygon(
        point: Point2D,
        poly: ULabelSpatialPayload2D,
    ): boolean {
        return turf.booleanPointInPolygon(turf.point(point), turf.polygon([poly]));
    }

    // Check if a point is within a ulabel complex polygon
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public static point_is_within_polygon_annotation(point: Point2D, annotation_object: Record<string, any>): boolean {
        // Check if a point is within any of the filled regions (non-holes)
        for (let i = 0; i < annotation_object["spatial_payload"].length; i++) {
            if (
                annotation_object["spatial_payload_holes"][i] === false &&
                GeometricUtils.point_is_within_simple_polygon(point, annotation_object["spatial_payload"][i])
            ) {
                return true;
            }
        }
        return false;
    }

    /** Squared distance from a point to a line segment, endpoints included. */
    public static point_segment_distance_squared(
        point: Point2D,
        kp1: Point2D,
        kp2: Point2D,
    ): number {
        const dx: number = kp2[0] - kp1[0];
        const dy: number = kp2[1] - kp1[1];
        const len_sq: number = dx * dx + dy * dy;
        let t: number = 0;
        if (len_sq > 0) {
            t = ((point[0] - kp1[0]) * dx + (point[1] - kp1[1]) * dy) / len_sq;
            t = Math.max(0, Math.min(1, t));
        }
        const nx: number = kp1[0] + t * dx - point[0];
        const ny: number = kp1[1] + t * dy - point[1];
        return nx * nx + ny * ny;
    }

    /** Whether a point falls within `threshold` of a polyline's path. */
    public static point_is_near_polyline(
        point: Point2D,
        polyline: ULabelSpatialPayload2D,
        threshold: number,
    ): boolean {
        if (polyline.length === 0) return false;
        const threshold_sq: number = threshold * threshold;
        if (polyline.length === 1) {
            const dx: number = polyline[0][0] - point[0];
            const dy: number = polyline[0][1] - point[1];
            return dx * dx + dy * dy <= threshold_sq;
        }
        for (let i = 0; i < polyline.length - 1; i++) {
            if (
                GeometricUtils.point_segment_distance_squared(point, polyline[i], polyline[i + 1]) <= threshold_sq
            ) {
                return true;
            }
        }
        return false;
    }

    /** Whether a point lies in an axis-aligned rectangle, edges included. */
    public static point_is_within_rect(point: Point2D, rect: Pick<ULabelContainingBox, "tlx" | "tly" | "brx" | "bry">): boolean {
        return point[0] >= rect.tlx && point[0] <= rect.brx && point[1] >= rect.tly && point[1] <= rect.bry;
    }

    /** Whether two axis-aligned rectangles overlap, edges included. */
    public static rects_overlap(a: Pick<ULabelContainingBox, "tlx" | "tly" | "brx" | "bry">, b: Pick<ULabelContainingBox, "tlx" | "tly" | "brx" | "bry">): boolean {
        return a.tlx <= b.brx && a.brx >= b.tlx && a.tly <= b.bry && a.bry >= b.tly;
    }

    /** Whether a line segment touches an axis-aligned rectangle (Liang-Barsky clip). */
    public static segment_intersects_rect(p1: Point2D, p2: Point2D, rect: Pick<ULabelContainingBox, "tlx" | "tly" | "brx" | "bry">): boolean {
        const dx: number = p2[0] - p1[0];
        const dy: number = p2[1] - p1[1];
        let t0: number = 0;
        let t1: number = 1;
        const edges: [number, number][] = [
            [-dx, p1[0] - rect.tlx],
            [dx, rect.brx - p1[0]],
            [-dy, p1[1] - rect.tly],
            [dy, rect.bry - p1[1]],
        ];
        for (const [p, q] of edges) {
            if (p === 0) {
                if (q < 0) return false;
            } else {
                const t: number = q / p;
                if (p < 0) {
                    if (t > t1) return false;
                    t0 = Math.max(t0, t);
                } else {
                    if (t < t0) return false;
                    t1 = Math.min(t1, t);
                }
            }
        }
        return true;
    }

    /** Whether any vertex or segment of a path touches a rectangle. `closed` adds the last -> first segment. */
    public static path_touches_rect(path: ULabelSpatialPayload2D, rect: Pick<ULabelContainingBox, "tlx" | "tly" | "brx" | "bry">, closed: boolean = false): boolean {
        if (path.length === 0) return false;
        if (path.length === 1) return GeometricUtils.point_is_within_rect(path[0], rect);
        for (let i = 0; i < path.length - 1; i++) {
            if (GeometricUtils.segment_intersects_rect(path[i], path[i + 1], rect)) return true;
        }
        return closed && GeometricUtils.segment_intersects_rect(path[path.length - 1], path[0], rect);
    }

    /** Even-odd ray cast: whether a point is inside a ring (closed or not). */
    public static point_is_within_ring(point: Point2D, ring: ULabelSpatialPayload2D): boolean {
        let inside: boolean = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i];
            const [xj, yj] = ring[j];
            if ((yi > point[1]) !== (yj > point[1]) && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) {
                inside = !inside;
            }
        }
        return inside;
    }

    /**
     * The cross bar of a tbar with stem `sp` -> `ep`: centred on `sp`,
     * perpendicular to the stem, as long as the stem.
     */
    public static tbar_cross_segment(sp: Point2D, ep: Point2D): ULabelSpatialPayload2D {
        const halflen: number = Math.sqrt(
            (sp[0] - ep[0]) * (sp[0] - ep[0]) + (sp[1] - ep[1]) * (sp[1] - ep[1]),
        ) / 2;
        const theta: number = Math.atan((ep[1] - sp[1]) / (ep[0] - sp[0]));
        return [
            [sp[0] + halflen * Math.sin(theta), sp[1] - halflen * Math.cos(theta)],
            [sp[0] - halflen * Math.sin(theta), sp[1] + halflen * Math.cos(theta)],
        ];
    }

    // Convert a bbox to a simple polygon by adding the last point
    public static bbox_to_simple_polygon(
        bbox: ULabelSpatialPayload2D,
    ): ULabelSpatialPayload2D {
        // bbox is just two points, so we need to add the other two as well as the final point
        return [
            bbox[0],
            [bbox[1][0], bbox[0][1]],
            bbox[1],
            [bbox[0][0], bbox[1][1]],
            bbox[0],
        ];
    }

    public static get_nearest_point_on_bounding_box(
        ref_x: number,
        ref_y: number,
        spatial_payload: ULabelSpatialPayload2D,
        dstmax: number = Infinity,
    ): PointAccessObject {
        const ret: PointAccessObject = {
            access: null,
            distance: null,
            point: null,
        };
        for (let bbi: number = 0; bbi < 2; bbi++) {
            for (let bbj: number = 0; bbj < 2; bbj++) {
                const kp: Point2D = [spatial_payload[bbi][0], spatial_payload[bbj][1]];
                const kpdst: number = Math.sqrt(Math.pow(kp[0] - ref_x, 2) + Math.pow(kp[1] - ref_y, 2));
                if (kpdst < dstmax && (ret["distance"] === null || kpdst < ret["distance"])) {
                    ret["access"] = `${bbi}${bbj}`;
                    ret["distance"] = kpdst;
                    ret["point"] = kp;
                }
            }
        }
        return ret;
    }

    public static get_nearest_point_on_bbox3(
        ref_x: number,
        ref_y: number,
        frame: number,
        spatial_payload: ULabelSpatialPayload3D,
        dstmax = Infinity,
    ): PointAccessObject {
        const ret: PointAccessObject = {
            access: null,
            distance: null,
            point: null,
        };
        for (let bbi: number = 0; bbi < 2; bbi++) {
            for (let bbj: number = 0; bbj < 2; bbj++) {
                const kp: Point2D = [spatial_payload[bbi][0], spatial_payload[bbj][1]];
                const kpdst: number = Math.sqrt(Math.pow(kp[0] - ref_x, 2) + Math.pow(kp[1] - ref_y, 2));
                if (kpdst < dstmax && (ret["distance"] === null || kpdst < ret["distance"])) {
                    ret["access"] = `${bbi}${bbj}`;
                    ret["distance"] = kpdst;
                    ret["point"] = kp;
                }
            }
        }
        let min_k: number = 0;
        let min: number = spatial_payload[0][2];
        let max_k: number = 1;
        let max: number = spatial_payload[1][2];
        if (max < min) {
            let tmp: number = min_k;
            min_k = max_k;
            max_k = tmp;
            tmp = min;
            min = max;
            max = tmp;
        }

        if (frame === min) {
            ret["access"] += "" + min_k;
        } else if (frame === max) {
            ret["access"] += "" + max_k;
        }
        return ret;
    }

    public static get_nearest_point_on_tbar(
        ref_x: number,
        ref_y: number,
        spatial_payload: ULabelSpatialPayload2D,
        dstmax = Infinity,
    ): PointAccessObject {
        // TODO intelligently test against three grabbable points
        const ret: PointAccessObject = {
            access: null,
            distance: null,
            point: null,
        };
        for (let tbi: number = 0; tbi < 2; tbi++) {
            const kp: Point2D = [spatial_payload[tbi][0], spatial_payload[tbi][1]];
            const kpdst: number = Math.sqrt(Math.pow(kp[0] - ref_x, 2) + Math.pow(kp[1] - ref_y, 2));
            if (kpdst < dstmax && (ret["distance"] === null || kpdst < ret["distance"])) {
                ret["access"] = `${tbi}${tbi}`;
                ret["distance"] = kpdst;
                ret["point"] = kp;
            }
        }
        return ret;
    }

    // Convert a tbar to a simple polygon
    public static tbar_to_simple_polygon(
        spatial_payload: ULabelSpatialPayload2D,
    ): ULabelSpatialPayload2D {
        // A tbar spatial_payload is just two points that define the middle line. To represent it as a polygon,
        // we must calculate the endpoints of the perpendicular line at the end of the tbar.
        const center_start_point: Point2D = spatial_payload[0];
        const center_end_point: Point2D = spatial_payload[1];
        const halflen = Math.sqrt(
            (center_start_point[0] - center_end_point[0]) * (center_start_point[0] - center_end_point[0]) + (center_start_point[1] - center_end_point[1]) * (center_start_point[1] - center_end_point[1]),
        ) / 2;
        const theta = Math.atan((center_end_point[1] - center_start_point[1]) / (center_end_point[0] - center_start_point[0]));
        const perpendicular_endpoint_1: Point2D = [
            center_start_point[0] + halflen * Math.sin(theta),
            center_start_point[1] - halflen * Math.cos(theta),
        ];
        const perpendicular_endpoint_2: Point2D = [
            center_start_point[0] - halflen * Math.sin(theta),
            center_start_point[1] + halflen * Math.cos(theta),
        ];

        // Now we make a polygon that starts at the start of the tbar, and goes out and back to each other endpoint
        return [
            center_start_point,
            perpendicular_endpoint_1,
            center_end_point,
            perpendicular_endpoint_2,
            center_start_point,
            center_end_point,
            // End back at the start
            center_start_point,
        ];
    }
}
