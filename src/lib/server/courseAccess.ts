// Which course a page or route may open. In the student app that is the one course for everybody, and
// the hidden staging course (mode.ts previewCourse) for staff only; for anyone else the staging course
// does not exist. In the owner's app every course is open to him, and to a guest only the ones he picked.
import "server-only";
import { previewCourse, studentCourse } from "../mode";
import { getCourse } from "./study";
import { mayOpen } from "./guests";
import { staffViewer } from "./staff";
import type { Course } from "../types";

export async function openCourse(slug: string): Promise<Course | null> {
  const student = studentCourse();
  if (student && slug !== student) {
    if (slug !== previewCourse() || !(await staffViewer())) return null;
  }
  if (!student && !(await mayOpen(slug))) return null;
  return getCourse(slug);
}

/** True when this slug is the staging course of the student app. */
export function isPreview(slug: string): boolean {
  return !!studentCourse() && slug === previewCourse();
}
