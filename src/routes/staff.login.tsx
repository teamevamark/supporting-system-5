import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { signInWithMobile, resetStaffPasswordWithDob, registerStaffProfile } from "@/lib/backoffice.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, CheckCircle2, Copy, Loader2, UserCheck, ShieldCheck } from "lucide-react";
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
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");

  // Registration Form State
  const registerFn = useServerFn(registerStaffProfile);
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

            {/* TAB 1: LOGIN (Existing Form) */}
            <TabsContent value="login">
              {/* Existing login form & reset password dialog */}
            </TabsContent>

            {/* TAB 2: REGISTER PROFILE (New Form) */}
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
                      <Label>വൈവാഹിക നില / Marital Status</Label>
                      <Select
                        value={form.marital_status}
                        onValueChange={(val) => setForm({ ...form, marital_status: val })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="married">വിവാഹിത / Married</SelectItem>
                          <SelectItem value="unmarried">അവിവാഹിത / Unmarried</SelectItem>
                          <SelectItem value="divorced">വിവാഹമോചിത / Divorced</SelectItem>
                          <SelectItem value="widow">വിധവ / Widow</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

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
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label>ജില്ല / District *</Label>
                      <Input
                        value={form.district}
                        onChange={(e) => setForm({ ...form, district: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>വാർഡ് നമ്പർ / Ward Number *</Label>
                      <Input
                        type="number"
                        value={form.ward_number}
                        onChange={(e) => setForm({ ...form, ward_number: e.target.value })}
                        required
                      />
                    </div>
                  </div>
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
    </div>
  );
}
