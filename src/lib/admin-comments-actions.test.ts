import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireAdminPage,
  getUser,
  updateComment,
  updateReport,
  eqId,
  eqComment,
  eqStatus,
  revalidatePath,
} = vi.hoisted(() => ({
  requireAdminPage: vi.fn(),
  getUser: vi.fn(),
  updateComment: vi.fn(),
  updateReport: vi.fn(),
  eqId: vi.fn(),
  eqComment: vi.fn(),
  eqStatus: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("./admin", () => ({ requireAdminPage }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { resolveReports, setCommentStatus } from "../app/[locale]/admin/comments/actions";

const COMMENT_ID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  getUser.mockResolvedValue({ data: { user: { id: "admin-1" } } });
  eqId.mockResolvedValue({ error: null });
  eqStatus.mockResolvedValue({ error: null });
  eqComment.mockReturnValue({ eq: eqStatus });
  updateComment.mockReturnValue({ eq: eqId });
  updateReport.mockReturnValue({ eq: eqComment });
  requireAdminPage.mockResolvedValue({
    auth: { getUser },
    from: (table: string) => ({
      update: table === "comment_reports" ? updateReport : updateComment,
    }),
  });
});

describe("setCommentStatus", () => {
  it("devuelve un código de sesión cuando el admin no está autenticado", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await setCommentStatus({ locale: "es", commentId: COMMENT_ID, status: "hidden" }))
      .toEqual({ ok: false, error: "sessionExpired" });
  });

  it("limpia los metadatos del estado anterior al ocultar", async () => {
    await setCommentStatus({ locale: "es", commentId: COMMENT_ID, status: "hidden" });
    expect(updateComment).toHaveBeenCalledWith({
      status: "hidden",
      hidden_at: expect.any(String),
      hidden_by: "admin-1",
      deleted_at: null,
      deleted_by: null,
    });
  });

  it("limpia los metadatos del estado anterior al eliminar", async () => {
    await setCommentStatus({ locale: "es", commentId: COMMENT_ID, status: "deleted" });
    expect(updateComment).toHaveBeenCalledWith({
      status: "deleted",
      hidden_at: null,
      hidden_by: null,
      deleted_at: expect.any(String),
      deleted_by: "admin-1",
    });
  });

  it("rechaza un commentId no UUID antes de actualizar", async () => {
    expect(await setCommentStatus({ locale: "es", commentId: "no-uuid", status: "hidden" }))
      .toEqual({ ok: false, error: "invalidId" });
    expect(updateComment).not.toHaveBeenCalled();
  });

  it("devuelve un código concreto cuando falla la actualización", async () => {
    eqId.mockResolvedValue({ error: { message: "RLS" } });
    expect(await setCommentStatus({ locale: "es", commentId: COMMENT_ID, status: "visible" }))
      .toEqual({ ok: false, error: "updateFailed" });
  });
});

describe("resolveReports", () => {
  it("rechaza un commentId no UUID antes de resolver", async () => {
    expect(await resolveReports({ locale: "es", commentId: "no-uuid" }))
      .toEqual({ ok: false, error: "invalidId" });
    expect(updateReport).not.toHaveBeenCalled();
  });

  it("resuelve solo los reportes abiertos y devuelve un código de error si falla", async () => {
    await resolveReports({ locale: "es", commentId: COMMENT_ID });
    expect(updateReport).toHaveBeenCalledWith({
      status: "resolved",
      resolved_by: "admin-1",
      resolved_at: expect.any(String),
    });
    expect(eqComment).toHaveBeenCalledWith("comment_id", COMMENT_ID);
    expect(eqStatus).toHaveBeenCalledWith("status", "open");

    eqStatus.mockResolvedValue({ error: { message: "RLS" } });
    expect(await resolveReports({ locale: "es", commentId: COMMENT_ID }))
      .toEqual({ ok: false, error: "resolveFailed" });
  });
});
