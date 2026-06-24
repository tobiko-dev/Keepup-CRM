import { useState } from "react";
import { useListContacts, useCreateContact, useImportContacts, exportContacts } from "@workspace/api-client-react";
import { ContactCircle, CreateContactInputCircle } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Search, Plus, SlidersHorizontal, Building, Users, Upload, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { getListContactsQueryKey, getGetMeQueryKey, getGetDashboardStatsQueryKey, getGetFollowUpsDueQueryKey, getGetGoneColdQueryKey } from "@workspace/api-client-react";
import { Textarea } from "@/components/ui/textarea";

const createContactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  company: z.string().optional().or(z.literal("")),
  role: z.string().optional().or(z.literal("")),
  location: z.string().optional().or(z.literal("")),
  circle: z.enum([CreateContactInputCircle.inner, CreateContactInputCircle.close, CreateContactInputCircle.casual, CreateContactInputCircle.distant]),
  cadenceDays: z.coerce.number().min(1, "Must be at least 1 day"),
});

export function Contacts() {
  const [search, setSearch] = useState("");
  const [circleFilter, setCircleFilter] = useState<ContactCircle | "all">("all");
  const { data: contacts, isLoading } = useListContacts({
    search: search || undefined,
    circle: circleFilter !== "all" ? circleFilter : undefined,
  });

  const createContact = useCreateContact();
  const importContacts = useImportContacts();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const handleImport = () => {
    if (!csvText.trim()) return;
    importContacts.mutate({ data: { csv: csvText } }, {
      onSuccess: (result) => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetFollowUpsDueQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetGoneColdQueryKey() });
        const description = result.skipped > 0
          ? `${result.imported} imported, ${result.skipped} skipped${result.limitReached ? " (free-tier limit reached)" : ""}.`
          : `${result.imported} imported.`;
        toast({
          title: result.limitReached ? "Partial import" : "Import complete",
          description,
          variant: result.limitReached ? "destructive" : undefined,
        });
        if (!result.limitReached) {
          setIsImportOpen(false);
          setCsvText("");
        }
      },
      onError: () => toast({ title: "Import failed", description: "Could not parse the CSV.", variant: "destructive" }),
    });
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const csv = await exportContacts();
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `keepup-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Export downloaded" });
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const form = useForm<z.infer<typeof createContactSchema>>({
    resolver: zodResolver(createContactSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      role: "",
      location: "",
      circle: CreateContactInputCircle.casual,
      cadenceDays: 30,
    },
  });

  const onSubmit = (values: z.infer<typeof createContactSchema>) => {
    createContact.mutate({ data: {
      ...values,
      email: values.email || null,
      phone: values.phone || null,
      company: values.company || null,
      role: values.role || null,
      location: values.location || null,
    } }, {
      onSuccess: () => {
        toast({ title: "Contact added" });
        setIsDialogOpen(false);
        form.reset();
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      },
      onError: (error: unknown) => {
        if (typeof error === "object" && error !== null && "status" in error && (error as { status?: number }).status === 402) {
          toast({
            title: "Limit reached",
            description: "Please upgrade to add more contacts.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Error",
            description: "Could not add contact.",
            variant: "destructive",
          });
        }
      }
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Contacts</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your network</p>
        </div>
        
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} disabled={isExporting}>
            <Download className="h-4 w-4 mr-2" />
            {isExporting ? "Exporting..." : "Export CSV"}
          </Button>

          <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Upload className="h-4 w-4 mr-2" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[560px]">
              <DialogHeader>
                <DialogTitle>Import Contacts from CSV</DialogTitle>
                <DialogDescription>
                  Paste a CSV exported from LinkedIn, Google Contacts, or Keepup. The first row must be a header row. We'll match common column names automatically.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <Textarea
                  placeholder={`First Name,Last Name,Email,Company,Position\nJane,Doe,jane@acme.com,Acme,Engineer`}
                  className="min-h-[180px] font-mono text-xs"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Imported contacts default to <strong>Casual</strong> with a 90-day cadence — adjust per contact afterwards.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsImportOpen(false)}>Cancel</Button>
                  <Button onClick={handleImport} disabled={!csvText.trim() || importContacts.isPending}>
                    {importContacts.isPending ? "Importing..." : "Import"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Contact
              </Button>
            </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add New Contact</DialogTitle>
              <DialogDescription>
                Add someone to your network.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Jane Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="circle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Circle</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select circle" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={CreateContactInputCircle.inner}>Inner Circle (14d)</SelectItem>
                            <SelectItem value={CreateContactInputCircle.close}>Close Circle (30d)</SelectItem>
                            <SelectItem value={CreateContactInputCircle.casual}>Casual (90d)</SelectItem>
                            <SelectItem value={CreateContactInputCircle.distant}>Distant (180d)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="cadenceDays"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cadence (Days)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input placeholder="jane@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone</FormLabel>
                        <FormControl>
                          <Input placeholder="+1..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="company"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company</FormLabel>
                        <FormControl>
                          <Input placeholder="Acme Inc" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <FormControl>
                          <Input placeholder="Engineer" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={createContact.isPending}>
                  {createContact.isPending ? "Adding..." : "Add Contact"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center bg-card p-2 rounded-lg border border-border shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search contacts..."
            className="pl-9 border-none bg-transparent shadow-none focus-visible:ring-0"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="h-6 w-px bg-border hidden sm:block" />
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <SlidersHorizontal className="h-4 w-4 text-muted-foreground ml-2" />
          <Select value={circleFilter} onValueChange={(v) => setCircleFilter(v as ContactCircle | "all")}>
            <SelectTrigger className="w-[140px] border-none bg-transparent shadow-none focus:ring-0 text-sm">
              <SelectValue placeholder="All Circles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Circles</SelectItem>
              <SelectItem value="inner">Inner Circle</SelectItem>
              <SelectItem value="close">Close Circle</SelectItem>
              <SelectItem value="casual">Casual</SelectItem>
              <SelectItem value="distant">Distant</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        ) : contacts && contacts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {contacts.map((contact, i) => (
              <Link key={contact.id} href={`/app/contacts/${contact.id}`}>
                <Card className="hover:border-primary/50 hover:shadow-md transition-all cursor-pointer group animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: `${i * 50}ms`, animationFillMode: 'both' }}>
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div
                        className="flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-white font-medium text-lg shadow-sm group-hover:scale-105 transition-transform"
                        style={{ backgroundColor: contact.avatarColor }}
                      >
                        {contact.name.split(" ").map(n => n[0]).join("").toUpperCase().substring(0, 2)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                          <h3 className="font-serif font-semibold text-foreground truncate text-lg">
                            {contact.name}
                          </h3>
                        </div>
                        
                        {(contact.role || contact.company) && (
                          <div className="flex items-center text-xs text-muted-foreground mb-2 truncate">
                            <Building className="h-3 w-3 mr-1 shrink-0" />
                            <span className="truncate">
                              {contact.role} {contact.role && contact.company && "at"} {contact.company}
                            </span>
                          </div>
                        )}
                        
                        <div className="flex items-center gap-2 mt-3 flex-wrap">
                          <Badge variant="secondary" className="text-[10px] uppercase font-semibold tracking-wider">
                            {contact.circle}
                          </Badge>
                          {(() => {
                            if (!contact.nextTouchAt) return null;
                            const nta = new Date(contact.nextTouchAt).getTime();
                            const days = Math.floor((Date.now() - nta) / (1000 * 60 * 60 * 24));
                            if (days >= 30) {
                              return <Badge variant="destructive" className="text-[10px] uppercase font-semibold tracking-wider">Gone cold</Badge>;
                            }
                            if (days >= 0) {
                              return <Badge className="text-[10px] uppercase font-semibold tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20">Due now</Badge>;
                            }
                            if (days >= -7) {
                              return <Badge variant="outline" className="text-[10px] uppercase font-semibold tracking-wider">Due in {Math.abs(days)}d</Badge>;
                            }
                            return null;
                          })()}
                          {contact.lastInteractionAt ? (
                            <span className="text-[10px] text-muted-foreground border-l border-border pl-2">
                              Last: {formatDistanceToNow(new Date(contact.lastInteractionAt), { addSuffix: true })}
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground border-l border-border pl-2">No contact yet</span>
                          )}
                        </div>
                        {contact.tags && contact.tags.length > 0 && (
                          <div className="flex items-center gap-1 mt-2 flex-wrap">
                            {contact.tags.slice(0, 4).map((t) => (
                              <span key={t} className="inline-flex items-center text-[10px] text-muted-foreground bg-secondary/60 rounded-md px-1.5 py-0.5">
                                #{t}
                              </span>
                            ))}
                            {contact.tags.length > 4 && (
                              <span className="text-[10px] text-muted-foreground">+{contact.tags.length - 4}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-serif font-medium text-foreground mb-1">No contacts found</h3>
            <p className="text-muted-foreground text-sm max-w-sm">
              {search || circleFilter !== "all" 
                ? "Try adjusting your search or filters." 
                : "Add your first contact to start building your intentional network."}
            </p>
            {(!search && circleFilter === "all") && (
              <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Contact
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}