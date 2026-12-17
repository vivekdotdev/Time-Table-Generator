import { useState, useEffect, useCallback, useRef } from "react";
import {
  Download,
  Trash2,
  Clock,
  FileText,
  List,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { AddClassForm } from "@/components/add-class-form";
import { WeeklyGrid } from "@/components/weekly-grid";
import { MobileSchedule } from "@/components/mobile-schedule";
import { ClassList } from "@/components/class-list";
import { ConflictAlert } from "@/components/conflict-alert";
import { EmptyState } from "@/components/empty-state";
import { exportToPDF, exportClassListPDF } from "@/lib/pdf-export";
import {
  loadTimetable,
  saveTimetable,
  findConflicts,
  autoArrangeClasses,
  generateId,
  getClassColor,
  formatRelativeTime,
} from "@/lib/timetable-utils";
import type { ClassItem, InsertClassItem } from "@shared/schema";

export default function Home() {
  const { toast } = useToast();
  const [initial] = useState(loadTimetable);
  const [classes, setClasses] = useState<ClassItem[]>(initial.classes);
  const conflicts = findConflicts(classes);
  const [lastSaved, setLastSaved] = useState<string | null>(initial.lastUpdated);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingClass = classes.find((item) => item.id === editingId);
  const lastWritten = useRef(classes);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lastWritten.current === classes) return;
    lastWritten.current = classes;
    const savedAt = saveTimetable(classes);
    setLastSaved(savedAt);
    if (!savedAt) toast({
      title: "Could not save in this browser",
      description: "Your changes are still on screen. Export a PDF before closing this tab.",
      variant: "destructive",
    });
  }, [classes, toast]);

  const handleAddClass = useCallback((classData: InsertClassItem) => {
    if (editingClass) {
      setClasses((prev) => prev.map((item) =>
        item.id === editingClass.id ? { ...item, ...classData } : item,
      ));
      setEditingId(null);
      toast({ title: "Class updated" });
      return;
    }
    const newClass: ClassItem = {
      ...classData,
      id: generateId(),
      color: getClassColor(classes.length),
    };
    setClasses((prev) => [...prev, newClass]);
    toast({
      title: "Class added",
      description: `"${classData.name}" has been added to your schedule.`,
    });
  }, [classes.length, editingClass, toast]);

  const handleDeleteClass = useCallback((id: string) => {
    const classToDelete = classes.find((entry) => entry.id === id);
    if (!classToDelete) return;
    setClasses((prev) => prev.filter((item) => item.id !== id));
    setEditingId((current) => current === id ? null : current);
    toast({ title: "Class removed", description: classToDelete.name });
  }, [classes, toast]);

  const handleClearAll = useCallback(() => {
    setClasses([]);
    setEditingId(null);
    setShowClearDialog(false);
    toast({
      title: "Schedule cleared",
      description: "All classes have been removed from your timetable.",
    });
  }, [toast]);

  const handleAutoArrange = useCallback(() => {
    if (classes.length === 0) return;
    const result = autoArrangeClasses(classes);
    if (result.conflicts.length || findConflicts(result.arranged).length) {
      toast({
        title: "Could not arrange every class",
        description: "Nothing was moved or removed. Edit overlapping or out-of-hours classes and try again.",
        variant: "destructive",
      });
      return;
    }
    setEditingId(null);
    setClasses(result.arranged);
    toast({ title: "Schedule optimized", description: "All classes fit without overlapping." });
  }, [classes, toast]);

  const handleExportPDF = useCallback(() => {
    if (classes.length === 0) {
      toast({
        title: "No classes to export",
        description: "Add some classes first before exporting.",
        variant: "destructive",
      });
      return;
    }
    exportToPDF(classes);
    toast({
      title: "PDF exported",
      description: "Your timetable has been downloaded as a PDF.",
    });
  }, [classes, toast]);

  const handleExportClassList = useCallback(() => {
    if (classes.length === 0) {
      toast({
        title: "No classes to export",
        description: "Add some classes first before exporting.",
        variant: "destructive",
      });
      return;
    }
    exportClassListPDF(classes);
    toast({
      title: "Class list exported",
      description: "Your class list has been downloaded as a PDF.",
    });
  }, [classes, toast]);

  const scrollToForm = useCallback(() => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo and title */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-primary flex items-center justify-center">
                <Clock className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="hidden sm:block">
                <h1 className="text-xl font-semibold tracking-tight">Time Table Generator</h1>
                {lastSaved && (
                  <p className="text-xs text-muted-foreground">
                    Saved {formatRelativeTime(lastSaved)}
                  </p>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="hidden sm:flex">
                {classes.length} class{classes.length !== 1 ? "es" : ""}
              </Badge>

              <Button
                variant="outline"
                size="sm"
                onClick={handleAutoArrange}
                disabled={classes.length === 0}
                className="hidden sm:flex"
                data-testid="button-auto-arrange"
              >
                <Wand2 className="h-4 w-4 mr-2" />
                Auto-Arrange
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={classes.length === 0}
                    aria-label="Export timetable"
                    data-testid="button-export-menu"
                  >
                    <Download className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Export</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleExportPDF} data-testid="menu-export-grid">
                    <FileText className="h-4 w-4 mr-2" />
                    Export Grid as PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportClassList} data-testid="menu-export-list">
                    <List className="h-4 w-4 mr-2" />
                    Export Class List as PDF
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {classes.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowClearDialog(true)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Clear all classes"
                  data-testid="button-clear-all"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}

              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Conflict alert */}
        {conflicts.length > 0 && (
          <ConflictAlert conflicts={conflicts} />
        )}

        {/* Mobile auto-arrange button */}
        <div className="sm:hidden">
          <Button
            variant="outline"
            onClick={handleAutoArrange}
            disabled={classes.length === 0}
            className="w-full"
            data-testid="button-auto-arrange-mobile"
          >
            <Wand2 className="h-4 w-4 mr-2" />
            Auto-Arrange Schedule
          </Button>
        </div>

        {/* Two-column layout on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column: Form and Class List */}
          <div className="lg:col-span-1 space-y-6" ref={formRef}>
            <AddClassForm key={editingClass?.id ?? "new"} onAddClass={handleAddClass}
              editingClass={editingClass} onCancelEdit={() => setEditingId(null)} />
            <ClassList
              classes={classes}
              conflicts={conflicts}
              onDeleteClass={handleDeleteClass}
              onEditClass={(id) => { setEditingId(id); scrollToForm(); }}
            />
          </div>

          {/* Right column: Schedule Grid */}
          <div className="lg:col-span-2">
            {classes.length === 0 ? (
              <EmptyState onAddClass={scrollToForm} />
            ) : (
              <>
                {/* Desktop grid */}
                <div className="hidden lg:block">
                  <WeeklyGrid
                    classes={classes}
                    conflicts={conflicts}
                    onDeleteClass={handleDeleteClass}
                  />
                </div>

                {/* Mobile accordion */}
                <MobileSchedule
                  classes={classes}
                  conflicts={conflicts}
                  onDeleteClass={handleDeleteClass}
                />
              </>
            )}
          </div>
        </div>
      </main>

      {/* Clear confirmation dialog */}
      <Dialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear All Classes?</DialogTitle>
            <DialogDescription>
              This will remove all {classes.length} class{classes.length !== 1 ? "es" : ""} from
              your schedule. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowClearDialog(false)}
              data-testid="button-cancel-clear"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleClearAll}
              data-testid="button-confirm-clear"
            >
              Clear All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
