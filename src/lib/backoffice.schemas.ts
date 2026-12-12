import { z } from "zod";

export const ADMIN_PERMISSIONS = [
  "staff:view",
  "staff:manage",
  "categories:manage",
  "locations:manage",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];
export type AppRole = "super_admin" | "admin" | "staff";

const permissionSchema = z.enum(ADMIN_PERMISSIONS);
const tenDigitMobileSchema = z.string().regex(/^\d{10}$/, "Enter exactly 10 digits.");
const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Password is too long.");

export const mobileLoginSchema = z.object({
  mobile_number: tenDigitMobileSchema,
  password: z.string().min(1, "Enter your password."),
});

export const superAdminLoginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const firstSuperAdminSchema = z
  .object({
    full_name: z.string().trim().min(2).max(120),
    mobile_number: tenDigitMobileSchema,
    password: passwordSchema,
    confirm_password: z.string(),
  })
  .refine((value) => value.password === value.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });
// ✅ Fix: Close isCalendarDate before the export:
function isCalendarDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const staffPublicRegisterSchema = z
  .object({
    // 01. Personal Information / വ്യക്തിഗത വിവരങ്ങൾ
    full_name: z.string().trim().min(2, "Full name is required.").max(120),
    mobile_number: tenDigitMobileSchema,
    whatsapp_number: z.string().trim().optional(),
    email: z.string().trim().email("Invalid email address.").optional().or(z.literal("")),
    date_of_birth: z.string().refine(isCalendarDate, "Enter a valid date of birth (YYYY-MM-DD)."),
    marital_status: z.enum(["married", "unmarried", "divorced", "widow", "other"], {
      message: "Please select marital status.",
    }),

    // 02. Address Details / വിലാസ വിവരങ്ങൾ
    full_address: z.string().trim().min(5, "Full address is required."),
    district: z.string().min(1, "Select district."),
    panchayath_id: z.string().uuid("Select your panchayath."),
    ward_number: z.coerce.number().min(1, "Enter a valid ward number.").max(100),

    // 03. Educational Qualification / വിദ്യാഭ്യാസ യോഗ്യത
    education: z.string().min(1, "Select education qualification."),

    // 04. Job Preferences / ജോലി താൽപര്യങ്ങൾ
    job_preferences: z.array(z.string()).min(1, "Select at least one job preference."),

    // 05. Work Availability / ജോലി സൗകര്യങ്ങൾ
    work_mode: z.enum(["wfh", "office", "both"]),
    available_device: z.enum(["smartphone", "computer", "both"]),
    internet_facility: z.enum(["yes", "no"]),
    daily_availability: z.string().min(1, "Select daily availability."),
    previous_experience: z.enum(["experienced", "fresher"]),

    // 06. Payment Preference / പ്രതിഫലം ലഭിക്കുന്ന രീതി
    payment_preference: z.enum(["upi", "bank_account"]),

    // Account credentials
    password: passwordSchema,
    confirm_password: z.string(),

    // 07. Declaration / പ്രഖ്യാപനവും സമ്മതവും
    declaration_accepted: z.literal(true, {
      message: "You must confirm the declaration to register.",
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });




export type StaffPublicRegisterInput = z.infer<typeof staffPublicRegisterSchema>;
  .object({
    // 01. Personal Information / വ്യക്തിഗത വിവരങ്ങൾ
    full_name: z.string().trim().min(2, "Full name is required.").max(120),
    mobile_number: tenDigitMobileSchema,
    whatsapp_number: z.string().trim().optional(),
    email: z.string().trim().email("Invalid email address.").optional().or(z.literal("")),
    date_of_birth: z.string().refine(isCalendarDate, "Enter a valid date of birth (YYYY-MM-DD)."),
    marital_status: z.enum(["married", "unmarried", "divorced", "widow", "other"], {
      message: "Please select marital status.",
    }),

    // 02. Address Details / വിലാസ വിവരങ്ങൾ
    full_address: z.string().trim().min(5, "Full address is required."),
    district: z.string().min(1, "Select district."),
    panchayath_id: z.string().uuid("Select your panchayath."),
    ward_number: z.coerce.number().min(1, "Enter a valid ward number.").max(100),

    // 03. Educational Qualification / വിദ്യാഭ്യാസ യോഗ്യത
    education: z.string().min(1, "Select education qualification."),

    // 04. Job Preferences / ജോലി താൽപര്യങ്ങൾ
    job_preferences: z.array(z.string()).min(1, "Select at least one job preference."),

    // 05. Work Availability / ജോലി സൗകര്യങ്ങൾ
    work_mode: z.enum(["wfh", "office", "both"]),
    available_device: z.enum(["smartphone", "computer", "both"]),
    internet_facility: z.enum(["yes", "no"]),
    daily_availability: z.string().min(1, "Select daily availability."),
    previous_experience: z.enum(["experienced", "fresher"]),

    // 06. Payment Preference / പ്രതിഫലം ലഭിക്കുന്ന രീതി
    payment_preference: z.enum(["upi", "bank_account"]),

    // Account credentials
    password: passwordSchema,
    confirm_password: z.string(),

    // 07. Declaration / പ്രഖ്യാപനവും സമ്മതവും
    declaration_accepted: z.literal(true, {
      message: "You must confirm the declaration to register.",
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

export type StaffPublicRegisterInput = z.infer<typeof staffPublicRegisterSchema>;

  
}
// Replace lines 46-56 with:
export const staffPasswordResetSchema = z
  .object({
    mobile_number: tenDigitMobileSchema, // Fixed variable name
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Provide date of birth in YYYY-MM-DD format."),
    new_password: z.string().min(8, "New password must be at least 8 characters."),
    confirm_password: z.string().min(8, "Confirm your new password."),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "New passwords do not match.",
    path: ["confirm_password"],
  });

export type StaffPasswordResetInput = z.infer<typeof staffPasswordResetSchema>;

// Add new schemas:
export const staffEditSchema = z.object({
  user_id: z.string().uuid(),
  full_name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  date_of_birth: z.string().refine(isCalendarDate, "Enter a valid calendar date."),
  panchayath_id: z.string().uuid("Choose a panchayath."),
  ward_id: z.string().uuid("Choose a ward."),
  job_category_id: z.string().uuid("Choose a category."),
});
export type StaffEditInput = z.infer<typeof staffEditSchema>;

export const adminResetStaffPasswordSchema = z
  .object({
    user_id: z.string().uuid(),
    new_password: passwordSchema,
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords do not match.",
    path: ["confirm_password"],
  });
export type AdminResetStaffPasswordInput = z.infer<typeof adminResetStaffPasswordSchema>;

export const deleteStaffSchema = z.object({
  user_id: z.string().uuid(),
});
export type DeleteStaffInput = z.infer<typeof deleteStaffSchema>;


export const adminCreateSchema = z
  .object({
    full_name: z.string().trim().min(2).max(120),
    mobile_number: tenDigitMobileSchema,
    password: passwordSchema,
    confirm_password: z.string(),
    permissions: z.array(permissionSchema).max(ADMIN_PERMISSIONS.length),
  })
  .refine((value) => value.password === value.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

export const adminUpdateSchema = z.object({
  user_id: z.string().uuid(),
  full_name: z.string().trim().min(2).max(120),
  mobile_number: tenDigitMobileSchema,
  permissions: z.array(permissionSchema).max(ADMIN_PERMISSIONS.length),
  is_active: z.boolean(),
});

export const staffCreateSchema = z
  .object({
    full_name: z.string().trim().min(2).max(120),
    mobile_number: tenDigitMobileSchema,
    date_of_birth: z.string().refine(isCalendarDate, "Enter a valid date."),
    panchayath_id: z.string().uuid(),
    ward_id: z.string().uuid(),
    job_category_id: z.string().uuid(),
    password: passwordSchema,
    confirm_password: z.string(),
  })
  .refine((value) => value.password === value.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

export const staffStatusSchema = z.object({
  user_id: z.string().uuid(),
  is_active: z.boolean(),
});

export function normalizeAdminPermissions(permissions: readonly AdminPermission[]) {
  const unique = [...new Set(permissions)];
  if (unique.includes("staff:manage") && !unique.includes("staff:view")) {
    unique.push("staff:view");
  }
  return unique;
}

export function canAccessModule(
  role: AppRole,
  permissions: readonly AdminPermission[],
  required: AdminPermission,
) {
  if (role === "super_admin") return true;
  if (role !== "admin") return false;
  if (required === "staff:view" && permissions.includes("staff:manage")) return true;
  return permissions.includes(required);
}

export function isStandardAdmin(role: AppRole | null | undefined): role is "admin" {
  return role === "admin";
}

export function canAccessStaffDashboard(
  role: AppRole | null | undefined,
  staffRecordIsActive: boolean,
) {
  return role === "staff" && staffRecordIsActive;
}

export function canManageAdminAccounts(role: AppRole | null | undefined) {
  return role === "super_admin";
}
