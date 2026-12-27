#!/bin/bash
# Vercel runs this before each build (vercel.json, ignoreCommand). Exit 0 = skip the build, 1 = build.
# This branch (study-notes) is the owner's app, but the student app's project (harmonic-analysis) is
# connected to the same repository and would build a preview of every push here. That preview is skipped.
# A production build is never skipped, so nothing breaks if this file ever reaches main.
if [ "$VERCEL_ENV" != "production" ]; then
  if [ "$VERCEL_PROJECT_ID" = "prj_dpoOtPHLBu9OwQAIUpbu5pdnngtB" ] || [ -n "$STUDENT_COURSE" ]; then
    echo "Student app preview of an owner's app branch: skipped"
    exit 0
  fi
fi
exit 1
