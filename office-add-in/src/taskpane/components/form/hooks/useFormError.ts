/*
 * SPDX-FileCopyrightText: 2025 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { FieldError, useFormContext, type FieldErrors } from "react-hook-form";

export function useFormError(name: string) {
  const {
    formState: { errors },
  } = useFormContext();

  const error = name.split(".").reduce<FieldErrors | FieldError | string | null>((acc, segment) => {
    if (!acc) return null;
    if (typeof acc === "string") return acc;
    if ("message" in acc) return acc.message?.toString() ?? null;
    return (acc as FieldErrors)[segment] ?? null;
  }, errors);

  if (!error) return null;
  if (typeof error === "string") return error;

  return "message" in error ? error.message?.toString() : null;
}
