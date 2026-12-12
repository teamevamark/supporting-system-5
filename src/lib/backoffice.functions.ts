import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { normalizeStaffPerformance, type StaffPerformanceSummary } from "./staff-performance";
import {
  adminCreateSchema,
  adminUpdateSchema,
  firstSuperAdminSchema,
  mobileLoginSchema,
  normalizeAdminPermissions,
  staffCreateSchema,
  staffStatusSchema,
  staffEditSchema,
  staffPasswordResetSchema,
  adminResetStaffPasswordSchema,
  deleteStaffSchema,
  staffPublicRegisterSchema, // 👈 ADD THIS
  type AdminPermission,
  type AppRole,
} from "./backoffice.schemas";


type UserSupabase = SupabaseClient<Database>;

export type BackOfficeAccess = {
  userId: string;
  fullName: string;
  mobileNumber: string | null;
  role: AppRole;
  permissions: AdminPermission[];
};

async function assertSuperAdmin(supabase: UserSupabase, userId: string) {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (error || !data) throw new Error("Only the Super Admin can perform this action.");
}

async function assertStaffManager(supabase: UserSupabase, userId: string) {
  const { data: isSuperAdmin, error: roleError } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (!roleError && isSuperAdmin) return;

  const { data: canManageStaff, error: permissionError } = await supabase.rpc("has_permission", {
    _user_id: userId,
    _permission: "staff:manage",
  });
  if (permissionError || !canManageStaff) {
    throw new Error("You do not have permission to manage staff.");
  }
}
export const resetStaffPasswordWithDob = createServerFn({ method: "POST" })
  .inputValidator((input) => staffPasswordResetSchema.parse(input))
  .handler(async ({ data }) => {
    const invalidVerification = new Error("Mobile number or date of birth is incorrect.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Verify profile with matching mobile, date of birth, and active status
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("user_id, is_active, date_of_birth")
      .eq("mobile_number", data.mobile_number)
      .eq("date_of_birth", data.date_of_birth)
      .maybeSingle();

    if (profileError || !profile?.is_active) {
      throw invalidVerification;
    }

    // 2. Ensure user has staff role
    const { data: roleData, error: roleError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", profile.user_id)
      .eq("role", "staff")
      .maybeSingle();

    if (roleError || !roleData) {
      throw new Error("This account is not registered as active staff.");
    }

    // 3. Update the password in Supabase Auth
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(profile.user_id, {
      password: data.new_password,
    });

    if (updateError) {
      throw new Error("Could not reset password. Please try again.");
    }

    return { ok: true };
  });

// 1. Edit Staff Member
export const updateStaffMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffEditSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: panchayath }, { data: ward }, { data: category }] = await Promise.all([
      context.supabase
        .from("panchayaths")
        .select("id")
        .eq("id", data.panchayath_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("wards")
        .select("id, panchayath_id")
        .eq("id", data.ward_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("job_categories")
        .select("id")
        .eq("id", data.job_category_id)
        .eq("is_active", true)
        .maybeSingle(),
    ]);

    if (!panchayath || !ward || ward.panchayath_id !== panchayath.id || !category) {
      throw new Error("Choose an active panchayath, its ward, and an active job category.");
    }

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.full_name,
        date_of_birth: data.date_of_birth,
      })
      .eq("user_id", data.user_id);
    if (profileError) throw new Error("Could not update staff profile.");

    const { error: staffError } = await supabaseAdmin
      .from("staff_members")
      .update({
        panchayath_id: data.panchayath_id,
        ward_id: data.ward_id,
        job_category_id: data.job_category_id,
      })
      .eq("user_id", data.user_id);
    if (staffError) throw new Error("Could not update staff assignment.");

    return { ok: true };
  });

export const listPublicPanchayaths = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("panchayaths")
      .select("id, name, district")
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (error) {
      throw new Error("Failed to load panchayaths.");
    }

    return data ?? [];
  });


export const registerStaffProfile = createServerFn({ method: "POST" })
  .inputValidator((input) => staffPublicRegisterSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Check duplicate mobile
    const { data: existingUser } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("mobile_number", data.mobile_number)
      .maybeSingle();

    if (existingUser) {
      throw new Error("This mobile number is already registered. Please sign in or reset password.");
    }

    // 2. Fetch or verify Panchayath and Ward
    const { data: panchayath } = await supabaseAdmin
      .from("panchayaths")
      .select("id")
      .eq("id", data.panchayath_id)
      .maybeSingle();

    if (!panchayath) {
      throw new Error("Selected panchayath was not found.");
    }

    // Find ward matching ward_number or fallback to first ward in panchayath
    const { data: ward } = await supabaseAdmin
      .from("wards")
      .select("id")
      .eq("panchayath_id", data.panchayath_id)
      .eq("ward_number", data.ward_number)
      .maybeSingle();

    // Default primary job category (or first available)
    const { data: primaryCategory } = await supabaseAdmin
      .from("job_categories")
      .select("id")
      .eq("is_active", true)
      .limit(1)
      .single();

    if (!primaryCategory) {
      throw new Error("System configuration issue: No active job category found.");
    }

    // 3. Create Auth user
    const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
      phone: `+91${data.mobile_number}`,
      password: data.password,
      phone_confirm: true,
      email: data.email || undefined,
      user_metadata: {
        full_name: data.full_name,
        marital_status: data.marital_status,
        whatsapp_number: data.whatsapp_number,
        education: data.education,
        work_mode: data.work_mode,
        payment_preference: data.payment_preference,
      },
    });

    if (authError || !created.user) {
      throw new Error(authError?.message || "Failed to create account. Please try again.");
    }

    const userId = created.user.id;

    // 4. Update Profile
    await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.full_name,
        mobile_number: data.mobile_number,
        date_of_birth: data.date_of_birth,
      })
      .eq("user_id", userId);

    // 5. Assign 'staff' role
    await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "staff" });

    // 6. Create staff membership record
    await supabaseAdmin.from("staff_members").insert({
      user_id: userId,
      panchayath_id: data.panchayath_id,
      ward_id: ward?.id || (await supabaseAdmin.from("wards").select("id").eq("panchayath_id", data.panchayath_id).limit(1).single()).data?.id!,
      ward_number: data.ward_number,
      job_category_id: primaryCategory.id,
      is_active: true,
    });

    return { ok: true, mobile_number: data.mobile_number };
  });


// 2. Admin Reset Password
export const adminResetStaffPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => adminResetStaffPasswordSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      password: data.new_password,
    });
    if (error) throw new Error("Could not reset password: " + error.message);

    return { ok: true };
  });

// 3. Delete Staff Member
export const deleteStaffMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => deleteStaffSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Guard: Prevent deletion if staff has claimed jobs
    const { count } = await supabaseAdmin
      .from("job_applications")
      .select("*", { count: "exact", head: true })
      .eq("staff_id", data.user_id);

    if (count && count > 0) {
      throw new Error(
        "Cannot delete a staff member with job applications or claims. Please deactivate them instead.",
      );
    }

    await supabaseAdmin.from("staff_members").delete().eq("user_id", data.user_id);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id).eq("role", "staff");
    await supabaseAdmin.from("profiles").delete().eq("user_id", data.user_id);
    await supabaseAdmin.auth.admin.deleteUser(data.user_id);

    return { ok: true };
  });

export const getFirstAdminSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existingSuperAdmin, error } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "super_admin")
      .limit(1)
      .maybeSingle();
    return { available: !error && !existingSuperAdmin };
  } catch {
    return { available: false };
  }
});

export const signInWithMobile = createServerFn({ method: "POST" })
  .inputValidator((input) => mobileLoginSchema.parse(input))
  .handler(async ({ data }) => {
    const invalidCredentials = new Error("Mobile number or password is incorrect.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mobileLoginAuthEmail, matchesIndianMobile } = await import("./mobile-auth.server");
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("user_id, is_active")
      .eq("mobile_number", data.mobile_number)
      .maybeSingle();
    if (profileError || !profile?.is_active) throw invalidCredentials;

    const { data: identity, error: identityError } = await supabaseAdmin.auth.admin.getUserById(
      profile.user_id,
    );
    const authUser = identity.user;
    if (identityError || !authUser || !matchesIndianMobile(authUser.phone, data.mobile_number)) {
      throw invalidCredentials;
    }

    let loginEmail = authUser.email;
    if (!loginEmail) {
      loginEmail = mobileLoginAuthEmail(data.mobile_number);
      const { error: emailError } = await supabaseAdmin.auth.admin.updateUserById(profile.user_id, {
        email: loginEmail,
        email_confirm: true,
      });
      if (emailError) throw invalidCredentials;
    }

    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Mobile sign-in is not configured.");

    const authClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    const { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
      email: loginEmail,
      password: data.password,
    });
    if (signInError || !signInData.session) throw invalidCredentials;

    return {
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    };
  });

export const createFirstSuperAdmin = createServerFn({ method: "POST" })
  .inputValidator((input) => firstSuperAdminSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const phone = `+91${data.mobile_number}`;
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      phone,
      phone_confirm: true,
      password: data.password,
      user_metadata: { full_name: data.full_name },
    });
    if (createError || !created.user) {
      const message = createError?.message.toLowerCase().includes("already")
        ? "That mobile number is already registered."
        : "Could not create the first administrator. Check the details and try again.";
      throw new Error(message);
    }

    const { data: claimed, error: claimError } = await supabaseAdmin.rpc(
      "claim_first_super_admin",
      { _user_id: created.user.id },
    );
    if (claimError || !claimed) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("First-time setup has already been completed. Sign in with your account.");
    }

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ full_name: data.full_name, mobile_number: data.mobile_number })
      .eq("user_id", created.user.id);
    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Could not finish first-time setup. Please try again.");
    }

    return { ok: true };
  });

export const getCurrentUserAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BackOfficeAccess | null> => {
    // 1. Fetch profile, roles, and permissions concurrently
    const [profileResult, rolesResult, permissionsResult] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("full_name, mobile_number, is_active")
        .eq("user_id", context.userId)
        .maybeSingle(),
      context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
      context.supabase.from("admin_permissions").select("permission").eq("user_id", context.userId),
    ]);

    if (profileResult.error || !profileResult.data?.is_active) return null;
    if (rolesResult.error) return null;

    const roles = rolesResult.data ?? [];
    const role: AppRole | undefined = roles.some((row) => row.role === "super_admin")
      ? "super_admin"
      : roles.some((row) => row.role === "admin")
        ? "admin"
        : roles.some((row) => row.role === "staff")
          ? "staff"
          : undefined;
    if (!role) return null;

    if (role === "staff") {
      const { data: staffMember, error: staffError } = await context.supabase
        .from("staff_members")
        .select("is_active")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (staffError || !staffMember?.is_active) return null;
    }

    const permissions =
      role === "admin"
        ? normalizeAdminPermissions((permissionsResult.data ?? []).map((row) => row.permission))
        : [];

    return {
      userId: context.userId,
      fullName: profileResult.data.full_name,
      mobileNumber: profileResult.data.mobile_number,
      role,
      permissions,
    };
  });

export const listAdminAccounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: roleRows, error: roleError } = await context.supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");
    if (roleError) throw new Error("Could not load administrators.");
    const userIds = (roleRows ?? []).map((row) => row.user_id);
    if (userIds.length === 0) return [];

    const [
      { data: profiles, error: profileError },
      { data: permissionRows, error: permissionError },
    ] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("user_id, full_name, mobile_number, is_active")
        .in("user_id", userIds),
      supabaseAdmin.from("admin_permissions").select("user_id, permission").in("user_id", userIds),
    ]);

    if (profileError || permissionError) {
      throw new Error("Could not load administrators.");
    }

    return (profiles ?? []).map((profile) => {
      const permissions = (permissionRows ?? [])
        .filter((item) => item.user_id === profile.user_id)
        .map((item) => item.permission);
      return {
        user_id: profile.user_id,
        full_name: profile.full_name,
        mobile_number: profile.mobile_number ?? "",
        is_active: profile.is_active,
        permissions: normalizeAdminPermissions(permissions),
      };
    });
  });

export const createAdminAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => adminCreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mobileLoginAuthEmail } = await import("./mobile-auth.server");
    const permissions = normalizeAdminPermissions(data.permissions);
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      phone: `+91${data.mobile_number}`,
      phone_confirm: true,
      email: mobileLoginAuthEmail(data.mobile_number),
      email_confirm: true,
      password: data.password,
      user_metadata: { full_name: data.full_name },
    });
    if (createError || !created.user) {
      const message = createError?.message.toLowerCase().includes("already")
        ? "That mobile number is already registered."
        : "Could not create the administrator. Check the details and try again.";
      throw new Error(message);
    }

    const userId = created.user.id;
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ full_name: data.full_name, mobile_number: data.mobile_number })
      .eq("user_id", userId);
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "admin" });
    const { error: permissionError } = permissions.length
      ? await supabaseAdmin.from("admin_permissions").insert(
          permissions.map((permission) => ({
            user_id: userId,
            permission,
            granted_by: context.userId,
          })),
        )
      : { error: null };

    if (profileError || roleError || permissionError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error("Could not finish administrator setup. Please try again.");
    }
    return { ok: true };
  });

export const updateAdminAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => adminUpdateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: adminRole, error: adminRoleError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("user_id", data.user_id)
      .eq("role", "admin")
      .maybeSingle();
    if (adminRoleError || !adminRole) throw new Error("Administrator not found.");

    const permissions = normalizeAdminPermissions(data.permissions);
    const { data: previousPermissions } = await supabaseAdmin
      .from("admin_permissions")
      .select("permission")
      .eq("user_id", data.user_id);
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      phone: `+91${data.mobile_number}`,
      phone_confirm: true,
    });
    if (authError) throw new Error("Could not update this administrator's mobile number.");

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.full_name,
        mobile_number: data.mobile_number,
        is_active: data.is_active,
      })
      .eq("user_id", data.user_id);
    if (profileError) throw new Error("Could not update this administrator.");

    const { error: deletePermissionsError } = await supabaseAdmin
      .from("admin_permissions")
      .delete()
      .eq("user_id", data.user_id);
    if (deletePermissionsError) throw new Error("Could not update permissions.");

    const { error: insertPermissionsError } = permissions.length
      ? await supabaseAdmin.from("admin_permissions").insert(
          permissions.map((permission) => ({
            user_id: data.user_id,
            permission,
            granted_by: context.userId,
          })),
        )
      : { error: null };
    if (insertPermissionsError) {
      const restore = previousPermissions ?? [];
      if (restore.length) {
        await supabaseAdmin.from("admin_permissions").insert(
          restore.map((item) => ({
            user_id: data.user_id,
            permission: item.permission,
            granted_by: context.userId,
          })),
        );
      }
      throw new Error("Could not update permissions.");
    }
    return { ok: true };
  });

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffCreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: panchayath }, { data: ward }, { data: category }] = await Promise.all([
      context.supabase
        .from("panchayaths")
        .select("id")
        .eq("id", data.panchayath_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("wards")
        .select("id, panchayath_id")
        .eq("id", data.ward_id)
        .eq("is_active", true)
        .maybeSingle(),
      context.supabase
        .from("job_categories")
        .select("id")
        .eq("id", data.job_category_id)
        .eq("is_active", true)
        .maybeSingle(),
    ]);
    if (!panchayath || !ward || ward.panchayath_id !== panchayath.id || !category) {
      throw new Error("Choose an active panchayath, its ward, and an active job category.");
    }

    const { data: duplicateProfile } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("mobile_number", data.mobile_number)
      .maybeSingle();
    if (duplicateProfile) throw new Error("That mobile number is already registered.");

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      phone: `+91${data.mobile_number}`,
      password: data.password,
      phone_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (createError || !created.user) {
      const message = createError?.message.toLowerCase().includes("already")
        ? "That mobile number is already registered."
        : "Could not create the staff account. Check the details and try again.";
      throw new Error(message);
    }

    const userId = created.user.id;
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.full_name,
        mobile_number: data.mobile_number,
        date_of_birth: data.date_of_birth,
      })
      .eq("user_id", userId);
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: "staff" });
    const { error: membershipError } = await supabaseAdmin.from("staff_members").insert({
      user_id: userId,
      panchayath_id: data.panchayath_id,
      ward_id: data.ward_id,
      job_category_id: data.job_category_id,
      created_by: context.userId,
    });

    if (profileError || roleError || membershipError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(
        "Could not finish staff setup. Please check the selected ward and try again.",
      );
    }
    return { ok: true };
  });

export const updateStaffStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => staffStatusSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaffManager(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: staffRole, error: staffRoleError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("user_id", data.user_id)
      .eq("role", "staff")
      .maybeSingle();
    if (staffRoleError || !staffRole) throw new Error("Staff member not found.");

    const { data: updatedStaff, error: staffError } = await supabaseAdmin
      .from("staff_members")
      .update({ is_active: data.is_active })
      .eq("user_id", data.user_id)
      .select("user_id")
      .maybeSingle();
    if (staffError || !updatedStaff) throw new Error("Could not update this staff member.");

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ is_active: data.is_active })
      .eq("user_id", data.user_id);
    if (profileError) {
      await supabaseAdmin
        .from("staff_members")
        .update({ is_active: !data.is_active })
        .eq("user_id", data.user_id);
      throw new Error("Could not update this staff member.");
    }
    return { ok: true };
  });

export const getDashboardMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: isAdmin }, { data: isSuperAdmin }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" }),
    ]);
    if (!isAdmin && !isSuperAdmin)
      throw new Error("You do not have access to the admin dashboard.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [panchayaths, wards, categories, staff, admins] = await Promise.all([
      supabaseAdmin.from("panchayaths").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("wards").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("job_categories").select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("staff_members")
        .select("user_id", { count: "exact", head: true })
        .eq("is_active", true),
      supabaseAdmin
        .from("user_roles")
        .select("user_id", { count: "exact", head: true })
        .eq("role", "admin"),
    ]);
    if ([panchayaths, wards, categories, staff, admins].some((result) => result.error)) {
      throw new Error("Could not load dashboard totals.");
    }
    return {
      panchayaths: panchayaths.count ?? 0,
      wards: wards.count ?? 0,
      categories: categories.count ?? 0,
      activeStaff: staff.count ?? 0,
      admins: admins.count ?? 0,
    };
  });

export type StaffDirectoryMember = {
  user_id: string;
  panchayath_id: string;
  ward_id: string;
  job_category_id: string;
  is_active: boolean;
  full_name: string;
  mobile_number: string;
  date_of_birth: string | null;
  performance: StaffPerformanceSummary;
};

export const listStaffDirectory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StaffDirectoryMember[]> => {
    const [{ data: isSuperAdmin }, { data: canViewStaff }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" }),
      context.supabase.rpc("has_permission", {
        _user_id: context.userId,
        _permission: "staff:view",
      }),
    ]);
    if (!isSuperAdmin && !canViewStaff) {
      throw new Error("You do not have permission to view staff.");
    }

    const { data: members, error: memberError } = await context.supabase
      .from("staff_members")
      .select("user_id, panchayath_id, ward_id, job_category_id, is_active")
      .order("created_at", { ascending: false });
    if (memberError) throw new Error("Could not load the staff directory.");
    if (!members?.length) return [];

    const userIds = members.map((member) => member.user_id);
    const [
      { data: profiles, error: profileError },
      { data: performanceRows, error: performanceError },
    ] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("user_id, full_name, mobile_number, date_of_birth")
        .in("user_id", userIds),
      context.supabase.rpc("get_staff_performance", { _staff_ids: userIds }),
    ]);

    if (profileError) throw new Error("Could not load staff profiles.");
    if (performanceError) throw new Error("Could not load staff performance.");

    const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
    const performanceByStaffId = new Map((performanceRows ?? []).map((row) => [row.staff_id, row]));

    return members.map((member) => {
      const profile = profileById.get(member.user_id);
      return {
        ...member,
        full_name: profile?.full_name ?? "Unnamed staff member",
        mobile_number: profile?.mobile_number ?? "",
        date_of_birth: profile?.date_of_birth ?? null,
        performance: normalizeStaffPerformance(performanceByStaffId.get(member.user_id) ?? null),
      };
    });
  });
