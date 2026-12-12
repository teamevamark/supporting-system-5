import { useState, useEffect, type FormEvent } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Award,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  IndianRupee,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

import {
  AdminPageHeader,
  EmptyState,
  FormField,
  InlineError,
} from "@/components/admin/admin-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { categoriesQueryOptions, locationsQueryOptions } from "@/lib/admin-data";
import { dashboardMetricsQueryOptions, staffDirectoryQueryOptions } from "@/lib/admin-queries";
import {
  createStaffAccount,
  updateStaffStatus,
  updateStaffMember,
  adminResetStaffPassword,
  deleteStaffMember,
} from "@/lib/backoffice.functions";
import type { StaffDirectoryMember } from "@/lib/backoffice.functions";
import type { StaffPerformanceJob } from "@/lib/staff-performance";
import { canAccessModule, staffCreateSchema } from "@/lib/backoffice.schemas";
import { createWardNumbers } from "@/lib/location-utils";
import { supabase } from "@/integrations/supabase/client";
import { Route as AdminRoute } from "./admin";

const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function formatPerformanceDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd MMM yyyy");
}

function performanceStatusLabel(status: string): string {
  switch (status) {
    case "assigned":
      return "Assigned";
    case "in_progress":
      return "In progress";
    case "unable_to_complete":
      return "Unable to complete";
    case "completed":
      return "Completed";
    default:
      return status.replaceAll("_", " ");
  }
}

function performanceStatusVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "completed") return "secondary";
  if (status === "unable_to_complete") return "destructive";
  if (status === "assigned") return "outline";
  return "default";
}

export const Route = createFileRoute("/admin/staff")({
  beforeLoad: ({ context }) => {
    const access = (context as any).access;
    if (!access || !canAccessModule(access.role, access.permissions, "staff:view")) {
      throw redirect({ to: "/admin" });
    }
  },

  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(staffDirectoryQueryOptions),
      context.queryClient.ensureQueryData(locationsQueryOptions),
      context.queryClient.ensureQueryData(categoriesQueryOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Elife Operations | Staff" },
      { name: "description", content: "Search, filter, and manage Elife staff assignments." },
      { property: "og:title", content: "Elife Operations | Staff" },
      {
        property: "og:description",
        content: "Search, filter, and manage Elife staff assignments.",
      },
    ],
  }),
  component: StaffPage,
});

function StaffPage() {
  const { access } = AdminRoute.useRouteContext();
  const canManageStaff = canAccessModule(access.role, access.permissions, "staff:manage");
  const { data: staff } = useSuspenseQuery(staffDirectoryQueryOptions);
  const { data: locations } = useSuspenseQuery(locationsQueryOptions);
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions);
  const queryClient = useQueryClient();

  const createStaff = useServerFn(createStaffAccount);
  const changeStaffStatus = useServerFn(updateStaffStatus);
  const editStaff = useServerFn(updateStaffMember);
  const resetStaffPw = useServerFn(adminResetStaffPassword);
  const removeStaff = useServerFn(deleteStaffMember);

  const [search, setSearch] = useState("");
  const [panchayathFilter, setPanchayathFilter] = useState("all");
  const [wardFilter, setWardFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Create modal state
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dob, setDob] = useState<Date | undefined>();
  const [selectedPanchayath, setSelectedPanchayath] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [formWards, setFormWards] = useState<Array<{ id: string; ward_number: number }>>([]);
  const [loadingFormWards, setLoadingFormWards] = useState(false);

  // Edit modal state
  const [editingMember, setEditingMember] = useState<any>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editDob, setEditDob] = useState<Date | undefined>();
  const [editPanchayath, setEditPanchayath] = useState("");
  const [editWard, setEditWard] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editWards, setEditWards] = useState<Array<{ id: string; ward_number: number }>>([]);
  const [loadingEditWards, setLoadingEditWards] = useState(false);

  // Reset password modal state
  const [resetMember, setResetMember] = useState<any>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Delete modal state
  const [deletingMember, setDeletingMember] = useState<any>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Ward numbers lookup
  const [wardNumbersMap, setWardNumbersMap] = useState<Record<string, number>>({});
  const [filterWards, setFilterWards] = useState<Array<{ id: string; ward_number: number }>>([]);

  const [performanceStaff, setPerformanceStaff] = useState<StaffDirectoryMember | null>(null);

  useEffect(() => {
    const wardIds = Array.from(new Set(staff.map((s) => s.ward_id).filter(Boolean)));
    if (wardIds.length === 0) return;
    supabase
      .from("wards")
      .select("id, ward_number")
      .in("id", wardIds)
      .then(({ data }) => {
        if (data) {
          const map: Record<string, number> = {};
          data.forEach((w) => {
            map[w.id] = w.ward_number;
          });
          setWardNumbersMap(map);
        }
      });
  }, [staff]);

  useEffect(() => {
    if (panchayathFilter === "all") {
      setFilterWards([]);
      setWardFilter("all");
      return;
    }
    const selectedP = locations.panchayaths.find((p) => p.id === panchayathFilter);
    if (!selectedP) return;

    supabase
      .from("wards")
      .select("id, ward_number")
      .eq("panchayath_id", selectedP.id)
      .eq("is_active", true)
      .order("ward_number")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setFilterWards(data);
        } else if (selectedP.ward_count) {
          const generated = createWardNumbers(selectedP.ward_count).map((n) => ({
            id: `temp-${n}`,
            ward_number: n,
          }));
          setFilterWards(generated);
        } else {
          setFilterWards([]);
        }
      });
  }, [panchayathFilter, locations.panchayaths]);

  useEffect(() => {
    if (!selectedPanchayath) {
      setFormWards([]);
      setSelectedWard("");
      return;
    }
    const p = locations.panchayaths.find((x) => x.id === selectedPanchayath);
    if (!p) return;

    setLoadingFormWards(true);
    supabase
      .from("wards")
      .select("id, ward_number")
      .eq("panchayath_id", p.id)
      .eq("is_active", true)
      .order("ward_number")
      .then(({ data }) => {
        setLoadingFormWards(false);
        if (data && data.length > 0) {
          setFormWards(data);
        } else if (p.ward_count) {
          const generated = createWardNumbers(p.ward_count).map((n) => ({
            id: `temp-${n}`,
            ward_number: n,
          }));
          setFormWards(generated);
        } else {
          setFormWards([]);
        }
      });
  }, [selectedPanchayath, locations.panchayaths]);

  useEffect(() => {
    if (!editPanchayath) {
      setEditWards([]);
      return;
    }
    const p = locations.panchayaths.find((x) => x.id === editPanchayath);
    if (!p) return;

    setLoadingEditWards(true);
    supabase
      .from("wards")
      .select("id, ward_number")
      .eq("panchayath_id", p.id)
      .eq("is_active", true)
      .order("ward_number")
      .then(({ data }) => {
        setLoadingEditWards(false);
        if (data && data.length > 0) {
          setEditWards(data);
        } else if (p.ward_count) {
          const generated = createWardNumbers(p.ward_count).map((n) => ({
            id: `temp-${n}`,
            ward_number: n,
          }));
          setEditWards(generated);
        } else {
          setEditWards([]);
        }
      });
  }, [editPanchayath, locations.panchayaths]);

  function startEdit(member: any) {
    setEditingMember(member);
    setEditError(null);
    setEditDob(member.date_of_birth ? new Date(member.date_of_birth) : undefined);
    setEditPanchayath(member.panchayath_id);
    setEditWard(member.ward_id);
    setEditCategory(member.job_category_id);
  }

  function panchayathName(id: string) {
    return locations.panchayaths.find((p) => p.id === id)?.name ?? "Unknown panchayath";
  }

  function wardName(id: string) {
    return wardNumbersMap[id] ? String(wardNumbersMap[id]) : id ? "—" : "All wards";
  }

  function categoryName(id: string) {
    return categories.find((c) => c.id === id)?.name ?? "Unknown category";
  }

  const filteredStaff = staff.filter((member) => {
    if (panchayathFilter !== "all" && member.panchayath_id !== panchayathFilter) return false;
    if (wardFilter !== "all" && member.ward_id !== wardFilter) return false;
    if (categoryFilter !== "all" && member.job_category_id !== categoryFilter) return false;
    if (statusFilter !== "all") {
      const active = statusFilter === "active";
      if (member.is_active !== active) return false;
    }
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      member.full_name.toLowerCase().includes(term) ||
      member.mobile_number.includes(term) ||
      panchayathName(member.panchayath_id).toLowerCase().includes(term) ||
      categoryName(member.job_category_id).toLowerCase().includes(term)
    );
  });

  async function toggleStatus(member: (typeof staff)[number]) {
    await changeStaffStatus({
      data: {
        user_id: member.user_id,
        is_active: !member.is_active,
      },
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
      queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
    ]);
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    const formData = new FormData(e.currentTarget);
    const result = staffCreateSchema.safeParse({
      full_name: String(formData.get("full_name") ?? ""),
      mobile_number: String(formData.get("mobile_number") ?? ""),
      date_of_birth: dob ? format(dob, "yyyy-MM-dd") : "",
      panchayath_id: selectedPanchayath,
      ward_id: selectedWard,
      job_category_id: selectedCategory,
      password: String(formData.get("password") ?? ""),
      confirm_password: String(formData.get("confirm_password") ?? ""),
    });
    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Check the staff details and try again.");
      return;
    }
    setBusy(true);
    try {
      await createStaff({ data: result.data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setOpen(false);
    } catch (err: any) {
      setErrorMessage(err.message || "Could not create staff account.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingMember) return;
    setEditError(null);
    const formData = new FormData(e.currentTarget);
    const fullName = String(formData.get("full_name") ?? "").trim();

    if (!fullName) {
      setEditError("Name is required.");
      return;
    }
    if (!editDob) {
      setEditError("Date of birth is required.");
      return;
    }
    if (!editWard) {
      setEditError("Choose a ward.");
      return;
    }

    setEditBusy(true);
    try {
      await editStaff({
        data: {
          user_id: editingMember.user_id,
          full_name: fullName,
          date_of_birth: format(editDob, "yyyy-MM-dd"),
          panchayath_id: editPanchayath,
          ward_id: editWard,
          job_category_id: editCategory,
        },
      });
      await queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey });
      setEditingMember(null);
    } catch (err: any) {
      setEditError(err.message || "Could not update staff member.");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resetMember) return;
    setResetError(null);

    if (newPassword.length < 8) {
      setResetError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetBusy(true);
    try {
      await resetStaffPw({
        data: {
          user_id: resetMember.user_id,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
      });
      setResetMember(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setResetError(err.message || "Could not reset password.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleDeleteStaff() {
    if (!deletingMember) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await removeStaff({
        data: {
          user_id: deletingMember.user_id,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setDeletingMember(null);
    } catch (err: any) {
      setDeleteError(err.message || "Could not delete staff member.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Staff Directory"
        description="Search, filter, and assign field staff across panchayaths."
        action={
          canManageStaff && (
            <Button
              onClick={() => {
                setErrorMessage(null);
                setDob(undefined);
                setSelectedPanchayath("");
                setSelectedWard("");
                setSelectedCategory("");
                setOpen(true);
              }}
            >
              <Plus className="mr-1.5 size-4" /> Add staff
            </Button>
          )
        }
      />

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, phone, panchayath…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={panchayathFilter} onValueChange={setPanchayathFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Panchayaths" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Panchayaths</SelectItem>
              {locations.panchayaths.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={wardFilter}
            onValueChange={setWardFilter}
            disabled={panchayathFilter === "all"}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Wards" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Wards</SelectItem>
              {filterWards.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  Ward {w.ward_number}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {filteredStaff.length === 0 ? (
          <EmptyState
            title="No staff members found"
            description="Try adjusting your search or filters, or add a new staff member."
          />
        ) : (
          <div className="overflow-hidden rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff member</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Job category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-44 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStaff.map((member) => (
                  <TableRow key={member.user_id}>
                    <TableCell>
                      <div className="font-medium">{member.full_name}</div>
                      <div className="text-xs text-muted-foreground">
                        +91 {member.mobile_number}
                      </div>
                    </TableCell>
                    <TableCell>
                      {panchayathName(member.panchayath_id)}
                      <div className="text-xs text-muted-foreground">
                        Ward {wardName(member.ward_id)}
                      </div>
                    </TableCell>
                    <TableCell>{categoryName(member.job_category_id)}</TableCell>
                    <TableCell>
                      <Badge variant={member.is_active ? "secondary" : "outline"}>
                        {member.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="View staff performance"
                          aria-label={`View performance for ${member.full_name}`}
                          onClick={() => setPerformanceStaff(member)}
                        >
                          <BarChart3 className="size-4" />
                        </Button>
                        {canManageStaff && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Edit staff details"
                              onClick={() => startEdit(member)}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Reset password"
                              onClick={() => {
                                setResetMember(member);
                                setResetError(null);
                                setNewPassword("");
                                setConfirmPassword("");
                              }}
                            >
                              <KeyRound className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title={member.is_active ? "Deactivate" : "Activate"}
                              onClick={() => void toggleStatus(member)}
                            >
                              {member.is_active ? (
                                <UserRoundX className="size-4" />
                              ) : (
                                <UserRoundCheck className="size-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              title="Delete staff"
                              onClick={() => {
                                setDeletingMember(member);
                                setDeleteError(null);
                              }}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog
        open={!!performanceStaff}
        onOpenChange={(isOpen) => !isOpen && setPerformanceStaff(null)}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Staff Performance</DialogTitle>
            <DialogDescription>
              Assignment history and approved rewards for {performanceStaff?.full_name}.
            </DialogDescription>
          </DialogHeader>
          {performanceStaff && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>+91 {performanceStaff.mobile_number}</span>
                <Badge variant={performanceStaff.is_active ? "secondary" : "outline"}>
                  {performanceStaff.is_active ? "Active staff" : "Inactive staff"}
                </Badge>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Jobs claimed</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {performanceStaff.performance.totalClaimed}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Completion rate</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {performanceStaff.performance.completionRate}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {performanceStaff.performance.completedCount} completed
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Assigned / in progress</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {performanceStaff.performance.inProgressCount}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Unable to complete</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {performanceStaff.performance.unableToCompleteCount}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Approved cash earned</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {rupeeFormatter.format(performanceStaff.performance.totalCashEarned)}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Approved points earned</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {performanceStaff.performance.totalPointsEarned}
                  </p>
                </Card>
              </div>

              <section className="space-y-3" aria-label="Recent job history">
                <div>
                  <h3 className="font-medium">Recent assignments</h3>
                  <p className="text-sm text-muted-foreground">
                    Showing up to the 10 most recent jobs.
                  </p>
                </div>
                {performanceStaff.performance.recentJobs.length === 0 ? (
                  <EmptyState
                    title="No job history yet"
                    description="Claimed jobs will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {performanceStaff.performance.recentJobs.map((job: StaffPerformanceJob) => (
                      <article key={job.id} className="space-y-3 rounded-lg border p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <h4 className="break-words font-medium">{job.job_title}</h4>
                            <p className="text-sm text-muted-foreground">
                              Scheduled {formatPerformanceDate(job.start_date)} –{" "}
                              {formatPerformanceDate(job.end_date)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Claimed {formatPerformanceDate(job.applied_at)}
                              {job.status_updated_at &&
                                ` · Updated ${formatPerformanceDate(job.status_updated_at)}`}
                            </p>
                          </div>
                          <Badge
                            variant={performanceStatusVariant(job.work_status)}
                            className="shrink-0"
                          >
                            {performanceStatusLabel(job.work_status)}
                          </Badge>
                        </div>
                        {job.remarks && (
                          <p className="whitespace-pre-wrap break-words border-t pt-3 text-sm text-muted-foreground">
                            {job.remarks}
                          </p>
                        )}
                        <p className="text-sm">
                          <span className="font-medium">Reward: </span>
                          {job.reward_approved_at
                            ? `${rupeeFormatter.format(job.approved_cash_amount)} · ${job.approved_points_amount} points`
                            : "Not approved"}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Staff Dialog */}
      <Dialog open={!!editingMember} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Staff Details</DialogTitle>
            <DialogDescription>
              Update name, date of birth, or assigned panchayath and ward.
            </DialogDescription>
          </DialogHeader>
          {editingMember && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <FormField id="edit_full_name" label="Full name">
                <Input
                  id="edit_full_name"
                  name="full_name"
                  defaultValue={editingMember.full_name}
                  required
                />
              </FormField>
              <div className="space-y-1.5">
                <span className="text-sm font-medium">Date of birth</span>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarDays className="mr-2 size-4" />
                      {editDob ? format(editDob, "PPP") : "Choose date of birth"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={editDob}
                      onSelect={setEditDob}
                      captionLayout="dropdown"
                      fromYear={1950}
                      toYear={new Date().getFullYear()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="edit_panchayath" label="Panchayath">
                  <Select value={editPanchayath} onValueChange={setEditPanchayath}>
                    <SelectTrigger id="edit_panchayath">
                      <SelectValue placeholder="Choose a panchayath" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations.panchayaths
                        .filter((p) => p.is_active)
                        .map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField id="edit_ward" label="Ward">
                  <Select
                    value={editWard}
                    onValueChange={setEditWard}
                    disabled={!editPanchayath || loadingEditWards}
                  >
                    <SelectTrigger id="edit_ward">
                      <SelectValue
                        placeholder={
                          loadingEditWards
                            ? "Loading wards…"
                            : editWards.length === 0
                              ? "No wards available"
                              : "Choose a ward"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {editWards.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          Ward {item.ward_number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              <FormField id="edit_category" label="Job category">
                <Select value={editCategory} onValueChange={setEditCategory}>
                  <SelectTrigger id="edit_category">
                    <SelectValue placeholder="Choose a job category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories
                      .filter((c) => c.is_active)
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </FormField>

              {editError && <InlineError message={editError} />}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingMember(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={editBusy}>
                  {editBusy ? "Saving…" : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Reset Password Dialog */}
      <Dialog open={!!resetMember} onOpenChange={(open) => !open && setResetMember(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Set a new password for <strong>{resetMember?.full_name}</strong> (+91{" "}
              {resetMember?.mobile_number}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <FormField id="new_password" label="New Password">
              <Input
                id="new_password"
                type="password"
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </FormField>
            <FormField id="confirm_password" label="Confirm Password">
              <Input
                id="confirm_password"
                type="password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </FormField>

            {resetError && <InlineError message={resetError} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetMember(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={resetBusy}>
                {resetBusy ? "Resetting…" : "Update Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Staff Confirmation Alert */}
      <AlertDialog
        open={!!deletingMember}
        onOpenChange={(open) => !open && setDeletingMember(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete{" "}
              <strong>{deletingMember?.full_name}</strong>? This action cannot be undone. Staff
              members who have claimed or completed jobs cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <InlineError message={deleteError} />}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteStaff();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteBusy}
            >
              {deleteBusy ? "Deleting…" : "Delete Staff"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Staff Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <FormField id="full_name" label="Full name">
              <Input id="full_name" name="full_name" placeholder="John Doe" required />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="mobile_number" label="Mobile number">
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                    +91
                  </span>
                  <Input
                    id="mobile_number"
                    name="mobile_number"
                    placeholder="9876543210"
                    maxLength={10}
                    className="rounded-l-none"
                    required
                  />
                </div>
              </FormField>
              <div className="space-y-1.5">
                <span className="text-sm font-medium">Date of birth</span>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarDays className="mr-2 size-4" />
                      {dob ? format(dob, "PPP") : "Choose date of birth"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={dob}
                      onSelect={setDob}
                      captionLayout="dropdown"
                      fromYear={1950}
                      toYear={new Date().getFullYear()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="panchayath_id" label="Panchayath">
                <Select value={selectedPanchayath} onValueChange={setSelectedPanchayath}>
                  <SelectTrigger id="panchayath_id">
                    <SelectValue placeholder="Choose a panchayath" />
                  </SelectTrigger>
                  <SelectContent>
                    {locations.panchayaths
                      .filter((item) => item.is_active)
                      .map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="ward_id" label="Ward">
                <Select
                  value={selectedWard}
                  onValueChange={setSelectedWard}
                  disabled={!selectedPanchayath || loadingFormWards}
                >
                  <SelectTrigger id="ward_id">
                    <SelectValue
                      placeholder={
                        loadingFormWards
                          ? "Loading wards…"
                          : !selectedPanchayath
                            ? "Choose a panchayath first"
                            : formWards.length === 0
                              ? "No wards available"
                              : "Choose a ward"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {formWards.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        Ward {item.ward_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>
            <FormField id="job_category_id" label="Job category">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger id="job_category_id">
                  <SelectValue placeholder="Choose a job category" />
                </SelectTrigger>
                <SelectContent>
                  {categories
                    .filter((item) => item.is_active)
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="password" label="Password" hint="Use at least 8 characters.">
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </FormField>
              <FormField id="confirm_password" label="Confirm password">
                <Input
                  id="confirm_password"
                  name="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </FormField>
            </div>
            {errorMessage && <InlineError message={errorMessage} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !selectedWard}>
                {busy ? "Creating…" : "Create staff account"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
