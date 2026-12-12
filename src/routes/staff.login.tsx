import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import {
  signInWithMobile,
  resetStaffPasswordWithDob,
  registerStaffProfile,
  listPublicPanchayaths,
} from "@/lib/backoffice.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertCircle, CheckCircle2, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/staff/login")({
  component: StaffLoginPage,
  head: () => ({
    meta: [
      { title: "Staff Portal | Login & Registration" },
      { name: "description", content: "Sign in or register for E-Life Society Women Staff Portal." },
    ],
  }),
});


function StaffLoginPage() {
  const navigate = useNavigate();
  const signInMobile = useServerFn(signInWithMobile);
  const resetPassword = useServerFn(resetStaffPasswordWithDob);
  const registerFn = useServerFn(registerStaffProfile);

  // Fetch Panchayaths for registration
  const fetchPanchayaths = useServerFn(listPublicPanchayaths);
  const [panchayaths, setPanchayaths] = useState<Array<{ id: string; name: string; district: string }>>([]);
  const [loadingPanchayaths, setLoadingPanchayaths] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingPanchayaths(true);
    fetchPanchayaths()
      .then((data) => {
        if (active) setPanchayaths(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPanchayaths(false);
      });
    return () => {
      active = false;
    };
  }, [fetchPanchayaths]);

  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  // ... rest of the existing state and form logic


function StaffLoginPage() {
  const navigate = useNavigate();
  const signInMobile = useServerFn(signInWithMobile);
  const resetPassword = useServerFn(resetStaffPasswordWithDob);
  const registerFn = useServerFn(registerStaffProfile);

  const [activeTab, setActiveTab] = useState<"login" | "register">("login");

  // Sign In State
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Forgot password dialog state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotMobile, setForgotMobile] = useState("");
  const [forgotDob, setForgotDob] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  // Registration Form State
  const [regLoading, setRegLoading] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    mobile_number: "",
    whatsapp_number: "",
    email: "",
    date_of_birth: "",
    marital_status: "married",
    full_address: "",
    district: "Ernakulam",
    panchayath_id: "",
    ward_number: "1",
    education: "Plus Two",
    job_preferences: [] as string[],
    work_mode: "both",
    available_device: "both",
    internet_facility: "yes",
    daily_availability: "3-4 Hours",
    previous_experience: "fresher",
    payment_preference: "upi",
    password: "",
    confirm_password: "",
    declaration_accepted: false,
  });

  const jobCategoriesList = [
    { id: "accounts", label: "അക്കൗണ്ട്സ് / Accounts" },
    { id: "data_entry", label: "ഡാറ്റ എൻട്രി / Data Entry" },
    { id: "tele_calling", label: "ടെലി കോളിംഗ് / Tele-Calling" },
    { id: "product_promo", label: "ഉൽപ്പന്ന പ്രമോഷൻ / Product Promotion" },
    { id: "customer_support", label: "കസ്റ്റമർ സപ്പോർട്ട് / Customer Support" },
    { id: "complaints", label: "പരാതി കൈകാര്യം ചെയ്യൽ / Complaint Handling" },
    { id: "online_office", label: "ഓൺലൈൻ ഓഫീസ് ജോലി / Online Office Work" },
    { id: "social_media", label: "സോഷ്യൽ മീഡിയ പ്രമോഷൻ / Social Media Promotion" },
    { id: "field_work", label: "ഫീൽഡ് വർക്ക് / Field Work" },
  ];

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);

    try {
      const cleanMobile = mobile.replace(/\D/g, "");
      if (cleanMobile.length !== 10) {
        throw new Error("Enter a valid 10-digit mobile number.");
      }

      const session = await signInMobile({
        data: {
          mobile_number: cleanMobile,
          password,
        },
      });

      const { error: sessionError } = await supabase.auth.setSession(session);
      if (sessionError) throw new Error("Could not initialize your session. Please try again.");

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Authentication failed.");

      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "staff")
        .maybeSingle();

      if (roleError || !roleData) {
        await supabase.auth.signOut();
        throw new Error("This account is not registered as active staff.");
      }

      navigate({ to: "/staff" });
    } catch (err: any) {
      setLoginError(err.message || "Invalid mobile number or password.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setResetError(null);
    setResetSuccess(null);

    const cleanMobile = forgotMobile.replace(/\D/g, "");
    if (cleanMobile.length !== 10) {
      setResetError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (!forgotDob) {
      setResetError("Please select your date of birth.");
      return;
    }
    if (newPassword.length < 8) {
      setResetError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetLoading(true);
    try {
      await resetPassword({
        data: {
          mobile_number: cleanMobile,
          date_of_birth: forgotDob,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
      });

      setResetSuccess("Password reset successfully. You can now log in.");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        setForgotOpen(false);
        setResetSuccess(null);
      }, 2000);
    } catch (err: any) {
      setResetError(err.message || "Could not reset password. Please check your details.");
    } finally {
      setResetLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegError(null);

    if (!form.declaration_accepted) {
      setRegError("പ്രഖ്യാപനവും സമ്മതവും ദയവായി അംഗീകരിക്കുക. (Please accept declaration).");
      return;
    }
    if (form.job_preferences.length === 0) {
      setRegError("കുറഞ്ഞത് ഒരു ജോലി എങ്കിലും തിരഞ്ഞെടുക്കുക. (Select at least one job preference).");
      return;
    }

    setRegLoading(true);
    try {
      await registerFn({ data: form as any });
      setRegSuccess(true);
      toast.success("Registration successful! You can now sign in.");
      setTimeout(() => {
        setActiveTab("login");
        setMobile(form.mobile_number);
        setRegSuccess(false);
      }, 2000);
    } catch (err: any) {
      setRegError(err.message || "Failed to register profile. Please try again.");
    } finally {
      setRegLoading(false);
    }
  }

  function handleCopyDetails() {
    const summary = `E-LIFE SOCIETY STAFF REGISTRATION
Full Name: ${form.full_name}
Mobile: +91 ${form.mobile_number}
WhatsApp: ${form.whatsapp_number}
Address: ${form.full_address}, District: ${form.district}, Ward: ${form.ward_number}
Education: ${form.education}
Preferences: ${form.job_preferences.join(", ")}`;
    navigator.clipboard.writeText(summary);
    toast.info("Registration details copied to clipboard!");
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-muted/40 py-8">
      <Card className="w-full max-w-2xl shadow-lg border-muted">
        <CardHeader className="text-center pb-4">
          <div className="text-xs uppercase tracking-widest text-primary font-bold">
            E-Life Society • Women Empowerment Programme
          </div>
          <CardTitle className="text-2xl font-bold mt-1">
            {activeTab === "login" ? "Staff Portal Sign In" : "വനിതാ സ്റ്റാഫ് രജിസ്ട്രേഷൻ"}
          </CardTitle>
          <CardDescription>
            {activeTab === "login"
              ? "Enter your 10-digit mobile number and password to access your staff dashboard."
              : "ഒരു വീട് – ഒരു സംരംഭം | Every Home, One Entrepreneur"}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as any)} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="login">Sign In (ലോഗിൻ)</TabsTrigger>
              <TabsTrigger value="register">Register Profile (രജിസ്ട്രേഷൻ)</TabsTrigger>
            </TabsList>

            {/* TAB 1: LOGIN */}
            <TabsContent value="login" className="space-y-4">
              <form onSubmit={handleLogin} className="space-y-4">
                {loginError && (
                  <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="mobile">Mobile Number (മൊബൈൽ നമ്പർ)</Label>
                  <div className="flex items-center rounded-md border bg-background">
                    <span className="border-r px-3 py-2 text-sm text-muted-foreground">+91</span>
                    <Input
                      id="mobile"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      className="border-0 focus-visible:ring-0 shadow-none"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password (പാസ്‌വേഡ്)</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotOpen(true);
                        setForgotMobile(mobile);
                        setResetError(null);
                        setResetSuccess(null);
                      }}
                      className="text-xs text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" disabled={loginLoading} className="w-full">
                  {loginLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign In (ലോഗിൻ ചെയ്യുക)
                </Button>
              </form>

              <div className="pt-2 text-center text-xs text-muted-foreground">
                New staff member? Click the{" "}
                <button
                  type="button"
                  onClick={() => setActiveTab("register")}
                  className="font-medium text-primary hover:underline"
                >
                  Register Profile
                </button>{" "}
                tab above to submit your registration.
              </div>
            </TabsContent>

            {/* TAB 2: REGISTER */}
            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-6">
                {regError && (
                  <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-md">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{regError}</span>
                  </div>
                )}
                {regSuccess && (
                  <div className="flex items-center gap-2 p-3 text-sm text-primary bg-primary/10 rounded-md">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Registration completed successfully! Switching to sign-in...</span>
                  </div>
                )}

                {/* Section 01: Personal Information */}
                <div className="rounded-lg border p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-primary border-b pb-1">
                    01. വ്യക്തിഗത വിവരങ്ങൾ / Personal Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>പൂർണ്ണ പേര് / Full Name *</Label>
                      <Input
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>മൊബൈൽ നമ്പർ / Mobile Number *</Label>
                      <div className="flex items-center rounded-md border bg-background">
                        <span className="border-r px-3 py-2 text-sm text-muted-foreground">+91</span>
                        <Input
                          type="tel"
                          maxLength={10}
                          placeholder="10-digit number"
                          value={form.mobile_number}
                          onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>വാട്സ്ആപ്പ് നമ്പർ / WhatsApp Number</Label>
                      <Input
                        value={form.whatsapp_number}
                        onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>ഇമെയിൽ / Email Address</Label>
                      <Input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>ജനനത്തീയതി / Date of Birth *</Label>
                      <Input
                        type="date"
                        value={form.date_of_birth}
                        onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>വൈവാഹിക നില / Marital Status *</Label>
                      <Select
                        value={form.marital_status}
                        onValueChange={(val) => setForm({ ...form, marital_status: val })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="married">വിവാഹിത / Married</SelectItem>
                          <SelectItem value="unmarried">അവിവാഹിത / Unmarried</SelectItem>
                          <SelectItem value="divorced">വിവാഹമോചിത / Divorced</SelectItem>
                          <SelectItem value="widow">വിധവ / Widow</SelectItem>
                          <SelectItem value="other">മറ്റുള്ളവ / Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Section 02: Address Details */}
               {/* Section 02: Address Details */}
<div className="rounded-lg border p-4 space-y-4">
  <h3 className="font-semibold text-sm text-primary border-b pb-1">
    02. വിലാസ വിവരങ്ങൾ / Address Details
  </h3>
  <div className="space-y-1.5">
    <Label>പൂർണ്ണ വിലാസം / Full Address *</Label>
    <Input
      value={form.full_address}
      onChange={(e) => setForm({ ...form, full_address: e.target.value })}
      placeholder="House name, Street, Post Office..."
      required
    />
  </div>
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
    {/* District */}
    <div className="space-y-1.5">
      <Label>ജില്ല / District *</Label>
      <Input
        value={form.district}
        onChange={(e) => setForm({ ...form, district: e.target.value })}
        placeholder="District"
        required
      />
    </div>

    {/* Panchayath Dropdown */}
    <div className="space-y-1.5">
      <Label>പഞ്ചായത്ത് / Panchayath *</Label>
      <Select
        value={form.panchayath_id}
        onValueChange={(val) => {
          const matched = panchayaths.find((p) => p.id === val);
          setForm({
            ...form,
            panchayath_id: val,
            district: matched?.district || form.district,
          });
        }}
        disabled={loadingPanchayaths}
      >
        <SelectTrigger>
          <SelectValue placeholder={loadingPanchayaths ? "Loading..." : "Select Panchayath"} />
        </SelectTrigger>
        <SelectContent>
          {panchayaths.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name} ({p.district})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>

    {/* Ward Number */}
    <div className="space-y-1.5">
      <Label>വാർഡ് നമ്പർ / Ward Number *</Label>
      <Input
        type="number"
        min={1}
        max={100}
        value={form.ward_number}
        onChange={(e) => setForm({ ...form, ward_number: e.target.value })}
        required
      />
    </div>
  </div>
</div>


                {/* Section 03: Educational Qualification */}
                <div className="rounded-lg border p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-primary border-b pb-1">
                    03. വിദ്യാഭ്യാസ യോഗ്യത / Educational Qualification
                  </h3>
                  <Select
                    value={form.education}
                    onValueChange={(val) => setForm({ ...form, education: val })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select qualification" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Below 10th">10-ാം ക്ലാസിന് താഴെ / Below 10th</SelectItem>
                      <SelectItem value="SSLC">എസ്.എസ്.എൽ.സി / SSLC (10th)</SelectItem>
                      <SelectItem value="Plus Two">പ്ലസ് ടു / Plus Two (12th)</SelectItem>
                      <SelectItem value="Degree">ബിരുദം / Degree</SelectItem>
                      <SelectItem value="PG">ബിരുദാനന്തര ബിരുദം / Post Graduate</SelectItem>
                      <SelectItem value="Diploma">ഡിപ്ലോമ / Diploma</SelectItem>
                      <SelectItem value="Other">മറ്റുള്ളവ / Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Section 04: Job Preferences */}
                <div className="rounded-lg border p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-primary border-b pb-1">
                    04. ജോലി താൽപര്യങ്ങൾ / Job Preferences
                  </h3>
                  <p className="text-xs text-muted-foreground">താൽപര്യമുള്ള എല്ലാ ജോലികളും തിരഞ്ഞെടുക്കുക / Select all applicable</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {jobCategoriesList.map((cat) => (
                      <label key={cat.id} className="flex items-center space-x-2 text-sm cursor-pointer p-1.5 rounded hover:bg-muted/50">
                        <Checkbox
                          checked={form.job_preferences.includes(cat.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setForm({ ...form, job_preferences: [...form.job_preferences, cat.id] });
                            } else {
                              setForm({ ...form, job_preferences: form.job_preferences.filter((x) => x !== cat.id) });
                            }
                          }}
                        />
                        <span>{cat.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Section 05: Work Availability */}
                <div className="rounded-lg border p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-primary border-b pb-1">
                    05. ജോലി സൗകര്യങ്ങൾ / Work Availability
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>ജോലി രീതി / Work Mode</Label>
                      <Select
                        value={form.work_mode}
                        onValueChange={(val) => setForm({ ...form, work_mode: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="wfh">വീട്ടിലിരുന്ന് (Work from Home)</SelectItem>
                          <SelectItem value="office">ഓഫീസിൽ (Office Work)</SelectItem>
                          <SelectItem value="both">രണ്ടും ചെയ്യാൻ തയ്യാറാണ് (Both)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>ലഭ്യമായ ഉപകരണം / Available Device</Label>
                      <Select
                        value={form.available_device}
                        onValueChange={(val) => setForm({ ...form, available_device: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="smartphone">സ്മാർട്ട് ഫോൺ (Smart Phone)</SelectItem>
                          <SelectItem value="computer">കമ്പ്യൂട്ടർ / ലാപ്ടോപ്പ് (Computer/Laptop)</SelectItem>
                          <SelectItem value="both">രണ്ടും ഉണ്ട് (Both)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>ഇന്റർനെറ്റ് സൗകര്യം / Internet Facility</Label>
                      <Select
                        value={form.internet_facility}
                        onValueChange={(val) => setForm({ ...form, internet_facility: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">ഉണ്ട് (Yes)</SelectItem>
                          <SelectItem value="no">ഇല്ല (No)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>ദിവസേന ജോലി ചെയ്യാവുന്ന സമയം / Daily Availability</Label>
                      <Select
                        value={form.daily_availability}
                        onValueChange={(val) => setForm({ ...form, daily_availability: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1-2 Hours">1 - 2 മണിക്കൂർ</SelectItem>
                          <SelectItem value="3-4 Hours">3 - 4 മണിക്കൂർ</SelectItem>
                          <SelectItem value="Full Time">മുഴുവൻ സമയം (Full Time)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>മുൻപരിചയം / Previous Experience</Label>
                      <Select
                        value={form.previous_experience}
                        onValueChange={(val) => setForm({ ...form, previous_experience: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fresher">തുടക്കക്കാരി / Fresher</SelectItem>
                          <SelectItem value="experienced">മുൻപരിചയം ഉണ്ട് / Experienced</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>പ്രതിഫലം ലഭിക്കുന്ന രീതി / Payment Preference</Label>
                      <Select
                        value={form.payment_preference}
                        onValueChange={(val) => setForm({ ...form, payment_preference: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="upi">UPI (GPay / PhonePe / Paytm)</SelectItem>
                          <SelectItem value="bank_account">ബാങ്ക് അക്കൗണ്ട് (Bank Account)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Password Setup */}
                <div className="rounded-lg border p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-primary border-b pb-1">
                    ലോഗിൻ പാസ്‌വേഡ് / Set Portal Password
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>പാസ്‌വേഡ് / Password *</Label>
                      <Input
                        type="password"
                        placeholder="At least 8 characters"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>സ്ഥിരീകരിക്കുക / Confirm Password *</Label>
                      <Input
                        type="password"
                        placeholder="Confirm password"
                        value={form.confirm_password}
                        onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Declaration */}
                <div className="p-4 bg-muted/40 rounded-lg space-y-3">
                  <label className="flex items-start space-x-2 cursor-pointer text-xs leading-relaxed">
                    <Checkbox
                      checked={form.declaration_accepted}
                      onCheckedChange={(checked) => setForm({ ...form, declaration_accepted: !!checked })}
                      className="mt-0.5"
                    />
                    <span>
                      ഞാൻ നൽകിയ വിവരങ്ങൾ ശരിയാണെന്ന് സ്ഥിരീകരിക്കുന്നു. E-Life Society-യുടെ ജോലി നിർദേശങ്ങളും നിയമങ്ങളും പാലിക്കാനും അനുവദിച്ച ജോലികൾ ഉത്തരവാദിത്തത്തോടെ പൂർത്തിയാക്കാനും സമ്മതിക്കുന്നു. (I confirm all information provided is accurate and agree to follow E-Life Society rules).
                    </span>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button type="button" variant="outline" onClick={handleCopyDetails} className="sm:w-1/2">
                    <Copy className="h-4 w-4 mr-2" /> രജിസ്ട്രേഷൻ വിവരങ്ങൾ പകർത്തുക
                  </Button>
                  <Button type="submit" disabled={regLoading} className="sm:w-1/2">
                    {regLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    രജിസ്റ്റർ ചെയ്യുക / Register Profile
                  </Button>
                </div>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Forgot Password Dialog */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Verify your registered 10-digit mobile number and date of birth to set a new password.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleResetPassword} className="space-y-4">
            {resetError && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{resetError}</span>
              </div>
            )}
            {resetSuccess && (
              <div className="flex items-center gap-2 rounded-md bg-primary/10 p-3 text-sm text-primary">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{resetSuccess}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="forgot-mobile">Mobile Number</Label>
              <div className="flex items-center rounded-md border bg-background">
                <span className="border-r px-3 py-2 text-sm text-muted-foreground">+91</span>
                <Input
                  id="forgot-mobile"
                  type="tel"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={forgotMobile}
                  onChange={(e) => setForgotMobile(e.target.value)}
                  className="border-0 focus-visible:ring-0 shadow-none"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="forgot-dob">Date of Birth</Label>
              <Input
                id="forgot-dob"
                type="date"
                value={forgotDob}
                onChange={(e) => setForgotDob(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setForgotOpen(false)}
                disabled={resetLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={resetLoading}>
                {resetLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Reset Password
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
