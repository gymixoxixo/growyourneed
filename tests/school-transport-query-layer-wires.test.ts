import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("school transport query-layer wires", () => {
  it("keeps shared transport assignment lookups on async query helpers", () => {
    const service = read("backend/services/school-transport.ts");

    expect(service).toContain('from "../db-query"');
    expect(service).toContain("export async function listTransportAssignmentsForSchool");
    expect(service).toContain("export async function listTransportAssignmentsForStudents");
    expect(service).toContain("export async function getTransportAssignmentForStudent");
    expect(service).toContain("qAll<StudentTransportAssignmentRow>");
    expect(service).toContain("qGet<StudentTransportAssignmentRow>");
    expect(service).not.toContain('from "../db"');
    expect(service).not.toContain("db.prepare");
    expect(service).not.toContain("db.transaction");
  });

  it("awaits transport lookups across admin, parent, teacher, and student routes", () => {
    const adminRoute = read("backend/routes/transportation.ts");
    const parentRoute = read("backend/routes/parent/transport.ts");
    const teacherRoute = read("backend/routes/teacher/transport.ts");
    const studentRoute = read("backend/routes/student/transport.ts");

    expect(adminRoute).toContain("await listTransportAssignmentsForSchool(");
    expect(parentRoute).toContain("await listTransportAssignmentsForStudents(");
    expect(teacherRoute).toContain("await listTransportAssignmentsForStudents(");
    expect(studentRoute).toContain("await getTransportAssignmentForStudent(");
  });

  it("keeps role transport read routes free of direct SQLite access", () => {
    for (const routePath of [
      "backend/routes/parent/transport.ts",
      "backend/routes/student/transport.ts",
      "backend/routes/teacher/transport.ts",
    ]) {
      const route = read(routePath);

      expect(route).not.toContain('from "../../db"');
      expect(route).not.toContain("db.prepare");
      expect(route).not.toContain("db.transaction");
    }
  });
});
