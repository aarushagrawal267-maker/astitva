/**
 * The founder's pieces are shown in the room as 3D impressions built from one photograph each
 * (scripts/products/3d/build_mesh.py), not scans. Client-safe constants shared by the hang (server) and the
 * room (client).
 */

/**
 * The caption every 3D impression carries, wherever the piece is shown in the room. The same words as the
 * content's MODEL_IMPRESSION_CAPTION, kept here so the client room does not bundle the content layer.
 */
export const IMPRESSION_CAPTION = "3D impression from photograph — not a scan of the piece";

/**
 * How far an impression turns either side of its front (radians). The models are relief-like, built from
 * the front: enough turn to read the relief, never far enough to see them edge-on.
 */
export const IMPRESSION_TURN = (35 * Math.PI) / 180;
