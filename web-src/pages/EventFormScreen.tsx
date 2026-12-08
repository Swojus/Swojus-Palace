import React from "react";
// import { RoomsDropdown } from "../components/RoomsDropdown";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  getDefaultInventory,
  mockRecords,
  saveMockRecord,
} from "../../src/data/mock";
import apiFetch from "../utils/api";
import { addStoredNotification } from "../../src/data/notificationLog";
import type { RecordItem } from "../../src/types";
import { ArrowLeft, CalendarDays, Save, X } from "lucide-react";
import PersonIcon from "@mui/icons-material/Person";
import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  TextField,
  Typography,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  Stack,
  Checkbox,
  FormControl,
  InputLabel,
  ListItemText,
  OutlinedInput,
  IconButton,
  Popover,
  Divider,
  Chip,
} from "@mui/material";
import { Grid } from "@mui/material";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { enIN } from "date-fns/locale";
import { PickersDay } from "@mui/x-date-pickers/PickersDay";
import { useMuhurt } from "../MuhurtContext";
import { useAuth } from "../AuthContext";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { normalizeVenueName, venueOptions } from "../../src/data/venues";

export function EventFormScreen({
  mode = "add",
}: {
  mode?: "add" | "edit" | "view";
}) {
  const navigate = useNavigate();
  const { user, isAdmin, loading: authLoading } = useAuth();
  const actorName = user?.name || user?.email || "User";
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();
  const enquiryId = searchParams.get("enquiryId");
  const dateParam = searchParams.get("date") || undefined;
  const asEditFlag = searchParams.get("asEdit");
  const isConvertingEnquiryForm = Boolean(enquiryId && asEditFlag === "1");

  const [existingEvent, setExistingEvent] = React.useState<any | undefined>(
    undefined,
  );
  const [saveError, setSaveError] = React.useState("");
  const [allEvents, setAllEvents] = React.useState<any[]>([]);
  const isManagerRoomEdit = mode === "edit" && user?.roleId === 2;
  const isReadOnly = mode === "view";

  React.useEffect(() => {
    let mounted = true;
    void apiFetch(`/api/events`, { method: "GET" })
      .then((r) => r.json())
      .then((data) => {
        if (!mounted) return;
        setAllEvents(Array.isArray(data) ? data : []);
      })
      .catch(() => setAllEvents([]));

    if ((mode === "edit" || mode === "view") && eventId) {
      void apiFetch(`/api/events/${eventId}`, { method: "GET" })
        .then((r) => r.json())
        .then((data) => {
          if (!mounted) return;
          setExistingEvent(data);
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, [mode, eventId]);
  const enquiry = enquiryId
    ? allEvents.find(
        (record) =>
          (record.id ?? record._id) === enquiryId &&
          record.eventSource === "Enquiry",
      )
    : undefined;
  const sourceRecord = existingEvent ?? enquiry;
  // New form state for all fields in the screenshot
  const [formData, setFormData] = React.useState({
    customer: sourceRecord?.customerName || "",
    phone: sourceRecord?.phone || "",
    altPhone: sourceRecord?.altPhone || "",
    eventType: sourceRecord?.eventType || "",
    venue: normalizeVenueName(sourceRecord?.venue),
    rooms: sourceRecord?.rooms || [],
    eventSource:
      existingEvent?.eventSource ||
      (isConvertingEnquiryForm || enquiry
        ? "Booking"
        : sourceRecord?.eventSource || "Enquiry"),
    confirmed: (sourceRecord as any)?.confirmed || false,
    eventDate: sourceRecord?.eventDate || dateParam || "",
    eventTime: sourceRecord?.eventTime || "",
  });

  React.useEffect(() => {
    setFormData({
      customer: sourceRecord?.customerName || "",
      phone: sourceRecord?.phone || "",
      altPhone: sourceRecord?.altPhone || "",
      eventType: sourceRecord?.eventType || "",
      venue: normalizeVenueName(sourceRecord?.venue),
      rooms: sourceRecord?.rooms || [],
      eventSource:
        (existingEvent && existingEvent.eventSource) ||
        (isConvertingEnquiryForm || enquiry
          ? "Booking"
          : sourceRecord?.eventSource || "Enquiry"),
      confirmed: (sourceRecord as any)?.confirmed || false,
      eventDate:
        (existingEvent && existingEvent.eventDate) ||
        sourceRecord?.eventDate ||
        dateParam ||
        "",
      eventTime:
        (existingEvent && existingEvent.eventTime) ||
        sourceRecord?.eventTime ||
        "",
    });
  }, [sourceRecord, existingEvent, enquiry]);

  function sanitizePhoneInput(value: string) {
    return value.replace(/\D/g, "").slice(0, 10);
  }

  function updateField(field: string, value: any) {
    if (isReadOnly) return;
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (isReadOnly) return;

    if (mode === "edit" && !existingEvent) {
      navigate(-1);
      return;
    }

    if (isManagerRoomEdit && existingEvent) {
      setSaveError("");
      void apiFetch(
        `/api/events/${existingEvent._id || existingEvent.id}/rooms`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rooms: formData.rooms }),
        },
      )
        .then(async (response) => {
          if (!response.ok) {
            const result = await response.json().catch(() => ({}));
            throw new Error(result.error || "Unable to update rooms.");
          }
          navigate(-1);
        })
        .catch((error: Error) => {
          setSaveError(error.message || "Unable to update rooms.");
        });
      return;
    }

    const inventory = existingEvent?.inventory?.length
      ? existingEvent.inventory
      : sourceRecord?.inventory?.length
        ? sourceRecord.inventory
        : getDefaultInventory();
    const targetId =
      existingEvent?.id ?? existingEvent?._id ?? enquiry?.id ?? enquiry?._id;
    const isConvertingEnquiry = Boolean(enquiry && !existingEvent);
    const isCreatingNewEvent = !existingEvent && !enquiry;

    const payload = {
      customerName: formData.customer,
      phone: formData.phone,
      altPhone: formData.altPhone,
      venue: formData.venue,
      rooms: formData.rooms,
      eventDate: formData.eventDate,
      eventTime: formData.eventTime,
      eventType: formData.eventType,
      eventSource: formData.eventSource as RecordItem["eventSource"],
      inventory,
    };

    const requestId =
      existingEvent?._id || existingEvent?.id || enquiry?._id || enquiry?.id;
    const shouldUpdateExistingRecord = Boolean(
      mode === "edit" || (isConvertingEnquiry && requestId),
    );

    if (mode === "edit" && existingEvent) {
      void apiFetch(`/api/events/${existingEvent._id || existingEvent.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
        .then((r) => r.json())
        .then(() => navigate(-1))
        .catch(() => {
          const savedRecord = saveMockRecord(payload as any, targetId);
          addStoredNotification(
            "updated",
            savedRecord.customerName ?? savedRecord.eventType ?? "Event",
            savedRecord.eventDate,
            actorName,
          );
          navigate(-1);
        });
      return;
    }

    if (isConvertingEnquiry && requestId) {
      void apiFetch(`/api/events/${requestId}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
        .then((r) => r.json())
        .then((savedRecord) => {
          addStoredNotification(
            "converted",
            savedRecord.customerName ?? savedRecord.eventType ?? "Event",
            savedRecord.eventDate,
            actorName,
          );
          navigate("/events", { replace: true });
        })
        .catch(() => {
          const savedRecord = saveMockRecord(payload as any, targetId);
          addStoredNotification(
            "converted",
            savedRecord.customerName ?? savedRecord.eventType ?? "Event",
            savedRecord.eventDate,
            actorName,
          );
          navigate("/events", { replace: true });
        });
      return;
    }

    // create new
    void apiFetch(`/api/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((savedRecord) => {
        const redirectPath =
          savedRecord.eventSource === "Enquiry" ? "/enquiries" : "/events";

        addStoredNotification(
          isCreatingNewEvent ? "created" : "converted",
          savedRecord.customerName ?? savedRecord.eventType ?? "Event",
          savedRecord.eventDate,
          actorName,
        );

        if (isConvertingEnquiry || isCreatingNewEvent || !existingEvent) {
          navigate(redirectPath, { replace: true });
        } else {
          navigate(-1);
        }
      })
      .catch(() => {
        // fallback to local
        const savedRecord = saveMockRecord(payload as any, targetId);
        const redirectPath =
          savedRecord.eventSource === "Enquiry" ? "/enquiries" : "/events";
        if (isCreatingNewEvent) {
          addStoredNotification(
            "created",
            savedRecord.customerName ?? savedRecord.eventType ?? "Event",
            savedRecord.eventDate,
            actorName,
          );
          navigate(redirectPath, { replace: true });
        } else {
          navigate(-1);
        }
      });
  }

  // Room group arrays for group-wise selection
  const phase1Rooms = [
    "Phase 1-101",
    "Phase 1-102",
    "Phase 1-103",
    "Phase 1-104",
    "Phase 1-105",
    "Phase 1-106",
    "Phase 1-107",
    "Phase 1-108",
    "Phase 1-109",
  ];
  const phase2Rooms = [
    "Phase 2-101",
    "Phase 2-102",
    "Phase 2-103",
    "Phase 2-104",
    "Phase 2-105",
    "Phase 2-106",
  ];
  const othersRooms = [
    "Others-101",
    "Others-102",
    "Others-103",
    "Others-104",
    "Others-105",
    "Others-106",
    "Others-107",
    "Others-108",
    "Others-109",
    "Others-110",
    "Others-201",
    "Others-202",
    "Others-203",
    "Others-204",
    "Others-205",
    "Others-206",
    "Others-207",
    "Others-208",
    "Others-209",
    "Others-210",
    "Others-301",
    "Others-302",
    "Others-303",
    "Others-304",
    "Others-305",
    "Others-306",
    "Others-307",
    "Others-308",
    "Others-309",
    "Others-310",
    "Others-401",
    "Others-402",
    "Others-403",
    "Others-404",
    "Others-405",
    "Others-406",
    "Others-407",
    "Others-408",
    "Others-409",
    "Others-410",
  ];
  const originalRooms = new Set<string>(existingEvent?.rooms ?? []);
  const selectedRooms: string[] = Array.isArray(formData.rooms)
    ? Array.from(
        new Set(
          formData.rooms.filter(
            (room: unknown): room is string =>
              typeof room === "string" && room.trim().length > 0,
          ),
        ),
      )
    : [];
  const roomsSummary = (
    <Box
      role="region"
      aria-label={isReadOnly ? "Rooms booked" : "Selected rooms"}
      sx={{
        p: 1.5,
        border: "1px solid rgba(148,163,184,0.35)",
        borderRadius: 2,
        background: "#f8fafc",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 1 }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
          {isReadOnly ? "Rooms booked" : "Selected rooms"}
        </Typography>
        <Chip
          size="small"
          label={`${selectedRooms.length} ${selectedRooms.length === 1 ? "room" : "rooms"}`}
          sx={{ fontWeight: 700 }}
        />
      </Stack>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
        {selectedRooms.length > 0 ? (
          selectedRooms.map((room) => (
            <Chip
              key={room}
              label={room}
              size="small"
              variant="outlined"
            />
          ))
        ) : (
          <Typography variant="body2" color="text.secondary">
            {isReadOnly ? "No rooms booked" : "No rooms selected"}
          </Typography>
        )}
      </Box>
    </Box>
  );
  const [roomsAnchorEl, setRoomsAnchorEl] = React.useState<null | HTMLElement>(
    null,
  );

  const { muhurtDates } = useMuhurt();
  React.useEffect(() => {
    if (mode === "edit" && !eventId) {
      navigate("/events", { replace: true });
      return;
    }

    if (
      mode === "edit" &&
      !authLoading &&
      !isAdmin &&
      user?.roleId !== 2
    ) {
      navigate("/events", { replace: true });
    }
    if (
      mode === "edit" &&
      user?.roleId === 2 &&
      existingEvent &&
      existingEvent.eventSource !== "Booking"
    ) {
      navigate("/events", { replace: true });
    }
  }, [
    mode,
    isAdmin,
    user?.roleId,
    authLoading,
    eventId,
    existingEvent,
    navigate,
  ]);

  // Helper function to format date to YYYY-MM-DD without timezone issues
  const toLocalIsoDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Helper function to parse ISO date string to Date without timezone issues
  const parseLocalIsoDate = (dateString: string): Date | null => {
    if (!dateString) return null;
    const [year, month, day] = dateString.split("-");
    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  };

  // Helper to check if a date is a muhurt date
  // Helper to get Muhurt info for a date
  const getMuhurtInfo = (date: Date) => {
    const iso = toLocalIsoDate(date);
    return muhurtDates.find((d) => d.date === iso) || null;
  };

  const isFromEnquiry = Boolean(enquiry && !existingEvent && !asEditFlag);
  const selectedDateBookings = formData.eventDate
    ? allEvents.filter(
        (record) =>
          record.eventSource === "Booking" &&
          record.eventDate === formData.eventDate &&
          (record.id ?? record._id) !==
            (existingEvent?.id ?? existingEvent?._id),
      )
    : [];
  const hasSelectedDateBooking = selectedDateBookings.length > 0;
  const selectedMuhurt = formData.eventDate
    ? getMuhurtInfo(
        parseLocalIsoDate(formData.eventDate) || new Date(),
      )
    : null;
  const selectedMuhurtColor =
    selectedMuhurt?.type === "Sub Muhurt"
      ? { background: "#e8f5e9", border: "#2e7d32", text: "#1b5e20" }
      : { background: "#ffebee", border: "#c62828", text: "#b71c1c" };

  const prefillFieldSx = isFromEnquiry
    ? {
        backgroundColor: "rgba(114,102,240,0.08)",
        borderRadius: 2,
        border: "1px solid rgba(114,102,240,0.6)",
        boxShadow: "0 0 0 1px rgba(114,102,240,0.12)",
      }
    : undefined;
  const scheduleAccentSx = isFromEnquiry
    ? {
        background:
          "linear-gradient(180deg, rgba(114,102,240,0.09), rgba(255,255,255,1))",
        borderRadius: 3,
        border: "1px solid rgba(114,102,240,0.55)",
        boxShadow: "0 0 0 1px rgba(114,102,240,0.1)",
        p: 2,
      }
    : undefined;

  const sectionLabelSx = {
    display: "inline-flex",
    alignItems: "center",
    px: 1.25,
    py: 0.55,
    borderRadius: 999,
    background: isFromEnquiry
      ? "linear-gradient(135deg, rgba(114,102,240,0.16), rgba(28,200,200,0.22))"
      : "rgba(39,48,66,0.06)",
    border: isFromEnquiry
      ? "1px solid rgba(114,102,240,0.45)"
      : "1px solid transparent",
  };

  const sectionBodySx = {
    mt: 1,
  };

  return (
    <Box sx={{ maxWidth: 600, mx: "auto", my: 0 }}>
      <form onSubmit={handleSubmit} autoComplete="off">
        {saveError && (
          <Typography role="alert" color="error" sx={{ mb: 1.5 }}>
            {saveError}
          </Typography>
        )}
        <Card
          sx={{
            mb: 3,
            border: isFromEnquiry
              ? "1.5px solid rgba(28,200,200,0.85)"
              : "1px solid transparent",
            boxShadow: isFromEnquiry
              ? "0 12px 32px rgba(28,200,200,0.16)"
              : "0 4px 20px rgba(39,48,66,0.08)",
            background: isFromEnquiry
              ? "linear-gradient(180deg, rgba(28,200,200,0.08), rgba(255,255,255,1))"
              : undefined,
          }}
        >
          <CardHeader
            sx={{
              background:
                "linear-gradient(135deg, var(--brand), var(--brand-deep))",
              color: "#fff",
              px: 3,
              py: 2.5,
            }}
            avatar={
              <Box
                sx={{
                  background:
                    "linear-gradient(135deg, rgba(255,255,255,0.18), rgba(255,255,255,0.12))",
                  borderRadius: 2,
                  p: 1.25,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <PersonIcon sx={{ color: "#fff" }} />
              </Box>
            }
            title={
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                spacing={1}
                sx={{ flexWrap: "wrap", gap: 1 }}
              >
                <Typography
                  variant="h6"
                  sx={{ color: "#fff", fontWeight: 800 }}
                >
                  {isReadOnly ? "Event Details" : "Basic Information"}
                </Typography>
                {isFromEnquiry && (
                  <Chip
                    label="Prefilled from enquiry"
                    size="small"
                    sx={{
                      fontWeight: 700,
                      background: "rgba(255,255,255,0.18)",
                      color: "#fff",
                      border: "1px solid rgba(255,255,255,0.24)",
                    }}
                  />
                )}
              </Stack>
            }
            subheader={
              isFromEnquiry
                ? "Convert enquiry into a confirmed event"
                : isReadOnly
                  ? "View the saved event details"
                  : isManagerRoomEdit
                    ? "Select additional rooms"
                    : "Add event details and select rooms"
            }
            subheaderTypographyProps={{
              sx: { color: "rgba(255,255,255,0.86)", fontWeight: 500 },
            }}
          />
          <CardContent>
            <fieldset
              className={isReadOnly ? "event-form-readonly-fields" : undefined}
              disabled={isReadOnly}
              style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }}
            >
            <Stack spacing={2}>
              <Box
                sx={{
                  pt: 0.5,
                  borderTop: isFromEnquiry
                    ? "1px solid rgba(114,102,240,0.35)"
                    : "1px solid rgba(39,48,66,0.08)",
                }}
              >
                <Box sx={{ ...sectionBodySx, ...scheduleAccentSx }}>
                  <LocalizationProvider
                    dateAdapter={AdapterDateFns}
                    adapterLocale={enIN}
                  >
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                        gap: 1.5,
                      }}
                    >
                      <Box>
                        <DatePicker
                          label="Date"
                          format="dd/MM/yyyy"
                          disabled={isManagerRoomEdit || isReadOnly}
                          value={parseLocalIsoDate(formData.eventDate)}
                          onChange={(date: Date | null) => {
                            if (date) {
                              updateField("eventDate", toLocalIsoDate(date));
                            } else {
                              updateField("eventDate", "");
                            }
                          }}
                          slots={{
                            day: (dayProps) => {
                              const dayMuhurt = getMuhurtInfo(dayProps.day);
                              return (
                                <PickersDay
                                  {...dayProps}
                                  sx={
                                    dayMuhurt
                                      ? {
                                          backgroundColor:
                                            dayMuhurt.type === "Sub Muhurt"
                                              ? "#2e7d32"
                                              : "#c62828",
                                          color: "#fff",
                                          borderRadius: "50%",
                                          "&:hover": {
                                            backgroundColor:
                                              dayMuhurt.type === "Sub Muhurt"
                                                ? "#1b5e20"
                                                : "#b71c1c",
                                          },
                                          border: "2px solid #fff",
                                        }
                                      : {}
                                  }
                                />
                              );
                            },
                          }}
                          slotProps={{
                            textField: {
                              variant: "outlined",
                              required: true,
                              fullWidth: true,
                              disabled: isManagerRoomEdit || isReadOnly,
                              InputLabelProps: { shrink: true },
                              sx: prefillFieldSx,
                            },
                          }}
                        />
                        {selectedMuhurt && (
                            <Box
                              sx={{
                                mt: 1,
                                p: 1,
                                bgcolor: selectedMuhurtColor.background,
                                borderRadius: 1,
                                border: `1px solid ${selectedMuhurtColor.border}`,
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  color: selectedMuhurtColor.text,
                                  fontWeight: 600,
                                }}
                              >
                                ✓ {selectedMuhurt.type}:{" "}
                                {selectedMuhurt.description}
                              </Typography>
                            </Box>
                          )}
                        {hasSelectedDateBooking && (
                          <Box
                            role="status"
                            aria-live="polite"
                            sx={{
                              mt: 1.25,
                              px: 1.5,
                              py: 1,
                              bgcolor: "rgba(255, 193, 7, 0.12)",
                              borderRadius: 2,
                              border: "1px solid rgba(255, 193, 7, 0.4)",
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 1,
                            }}
                          >
                            <Box
                              sx={{
                                mt: 0.15,
                                width: 18,
                                height: 18,
                                borderRadius: "50%",
                                bgcolor: "warning.main",
                                color: "#fff",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "0.72rem",
                                fontWeight: 800,
                                flexShrink: 0,
                              }}
                            >
                              !
                            </Box>
                            <Typography
                              variant="body2"
                              sx={{
                                color: "warning.dark",
                                fontWeight: 700,
                                lineHeight: 1.5,
                              }}
                            >
                              Note: This date already has{" "}
                              {selectedDateBookings.length} booked event
                              {selectedDateBookings.length === 1 ? "" : "s"}.
                              You can still add another event.
                            </Typography>
                          </Box>
                        )}
                      </Box>
                      <Box>
                        <TextField
                          label="Time"
                          type="time"
                          value={formData.eventTime}
                          onChange={(e) =>
                            updateField("eventTime", e.target.value)
                          }
                          disabled={isManagerRoomEdit || isReadOnly}
                          InputLabelProps={{ shrink: true }}
                          required
                          fullWidth
                          sx={prefillFieldSx}
                        />
                      </Box>
                    </Box>
                  </LocalizationProvider>
                </Box>
              </Box>
              <TextField
                label="Customer *"
                placeholder="Customer name"
                value={formData.customer}
                onChange={(e) => updateField("customer", e.target.value)}
                disabled={isManagerRoomEdit || isReadOnly}
                required
                fullWidth
                sx={prefillFieldSx}
              />
              <TextField
                label="Phone *"
                placeholder="9876543210"
                value={formData.phone}
                onChange={(e) =>
                  updateField("phone", sanitizePhoneInput(e.target.value))
                }
                disabled={isManagerRoomEdit || isReadOnly}
                required
                fullWidth
                inputProps={{
                  maxLength: 10,
                  inputMode: "numeric",
                  pattern: "[0-9]*",
                }}
                sx={prefillFieldSx}
              />
              <TextField
                label="Alternative Number"
                placeholder="9876543210"
                value={formData.altPhone}
                onChange={(e) =>
                  updateField("altPhone", sanitizePhoneInput(e.target.value))
                }
                disabled={isManagerRoomEdit || isReadOnly}
                fullWidth
                inputProps={{
                  maxLength: 10,
                  inputMode: "numeric",
                  pattern: "[0-9]*",
                }}
                sx={prefillFieldSx}
              />
              <TextField
                select
                label="Event Type *"
                value={formData.eventType}
                onChange={(e) => updateField("eventType", e.target.value)}
                disabled={isManagerRoomEdit || isReadOnly}
                required
                fullWidth
                sx={prefillFieldSx}
                SelectProps={{
                  MenuProps: {
                    PaperProps: {
                      sx: { maxHeight: "min(50vh, 320px)" },
                    },
                  },
                }}
              >
                <MenuItem value="">Select event type...</MenuItem>
                <MenuItem value="Birthday">Birthday</MenuItem>
                <MenuItem value="Carnival">Carnival</MenuItem>
                <MenuItem value="Conference">Conference</MenuItem>
                <MenuItem value="Corporate">Corporate</MenuItem>
                <MenuItem value="Engagement">Engagement</MenuItem>
                <MenuItem value="Haldi">Haldi</MenuItem>
                <MenuItem value="Mayra">Mayra</MenuItem>
                <MenuItem value="Munja">Munja</MenuItem>
                <MenuItem value="Sangeet">Sangeet</MenuItem>
                <MenuItem value="Wedding">Wedding</MenuItem>
                <MenuItem value="Other">Other</MenuItem>
              </TextField>
              <TextField
                select
                label="Venue *"
                value={formData.venue}
                onChange={(e) => updateField("venue", e.target.value)}
                disabled={isManagerRoomEdit || isReadOnly}
                required
                fullWidth
                sx={prefillFieldSx}
                // placeholder and SelectProps reverted
              >
                <MenuItem value="">Select venue...</MenuItem>
                {venueOptions.map((venue) => (
                  <MenuItem value={venue} key={venue}>
                    {venue}
                  </MenuItem>
                ))}
              </TextField>
              {isReadOnly ? (
                roomsSummary
              ) : (
                <>
                  {/* Group-wise Multi-Select Dropdown for Rooms */}
                  <FormControl fullWidth required sx={prefillFieldSx}>
                <InputLabel
                  id="rooms-multiselect-label"
                  htmlFor="rooms-multiselect-input"
                >
                  Rooms *
                </InputLabel>
                <OutlinedInput
                  id="rooms-multiselect-input"
                  label="Rooms *"
                  value={formData.rooms}
                  readOnly
                  disabled={isReadOnly}
                  // placeholder reverted
                  endAdornment={
                    <IconButton
                      onClick={
                        isReadOnly
                          ? undefined
                          : (e) => setRoomsAnchorEl(e.currentTarget)
                      }
                      edge="end"
                      size="small"
                      disabled={isReadOnly}
                    >
                      <ExpandMoreIcon />
                    </IconButton>
                  }
                  onClick={(e) => setRoomsAnchorEl(e.currentTarget)}
                  sx={{
                    cursor: "pointer",
                    background: isFromEnquiry
                      ? "linear-gradient(180deg, rgba(114,102,240,0.09), rgba(255,255,255,0.98))"
                      : "#fafbff",
                  }}
                />
              </FormControl>
              <Popover
                open={Boolean(roomsAnchorEl) && !isReadOnly}
                anchorEl={roomsAnchorEl}
                onClose={() => setRoomsAnchorEl(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                transformOrigin={{ vertical: "top", horizontal: "center" }}
                PaperProps={{
                  sx: {
                    width: "min(400px, calc(100vw - 32px))",
                    minWidth: 0,
                    maxWidth: "calc(100vw - 32px)",
                    boxSizing: "border-box",
                    maxHeight: "min(70vh, 480px)",
                    overflowY: "auto",
                    overscrollBehavior: "contain",
                  },
                }}
              >
                <Box sx={{ p: { xs: 1, sm: 2 }, minWidth: 0 }}>
                  {/* PADMA room group */}
                  <Box sx={{ mb: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                      <Checkbox
                        disabled={isReadOnly}
                        checked={phase1Rooms.every((r) =>
                          formData.rooms.includes(r),
                        )}
                        indeterminate={
                          phase1Rooms.some((r) => formData.rooms.includes(r)) &&
                          !phase1Rooms.every((r) => formData.rooms.includes(r))
                        }
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateField(
                            "rooms",
                            checked
                              ? Array.from(
                                  new Set([...formData.rooms, ...phase1Rooms]),
                                )
                              : formData.rooms.filter(
                                  (r: string) =>
                                    !phase1Rooms.includes(r) ||
                                    (isManagerRoomEdit && originalRooms.has(r)),
                                ),
                          );
                        }}
                        size="small"
                      />
                      <Typography sx={{ fontWeight: 600 }}>
                        PADMA (9)
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: 1,
                      }}
                    >
                      {phase1Rooms.map((room) => (
                        <Box
                          key={room}
                          sx={{ display: "flex", alignItems: "center" }}
                        >
                          <Checkbox
                            checked={formData.rooms.includes(room)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              if (
                                !checked &&
                                isManagerRoomEdit &&
                                originalRooms.has(room)
                              ) {
                                return;
                              }
                              updateField(
                                "rooms",
                                checked
                                  ? [...formData.rooms, room]
                                  : formData.rooms.filter(
                                      (r: string) => r !== room,
                                    ),
                              );
                            }}
                            disabled={
                              isReadOnly ||
                              (isManagerRoomEdit && originalRooms.has(room))
                            }
                            size="small"
                          />
                          <ListItemText
                            primary={room.replace(/^[^-]+-/, "")}
                            sx={{ display: "inline" }}
                          />
                        </Box>
                      ))}
                    </Box>
                  </Box>
                  <Divider sx={{ my: 1 }} />
                  {/* SONCHAFA room group */}
                  <Box sx={{ mb: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                      <Checkbox
                        disabled={isReadOnly}
                        checked={phase2Rooms.every((r) =>
                          formData.rooms.includes(r),
                        )}
                        indeterminate={
                          phase2Rooms.some((r) => formData.rooms.includes(r)) &&
                          !phase2Rooms.every((r) => formData.rooms.includes(r))
                        }
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateField(
                            "rooms",
                            checked
                              ? Array.from(
                                  new Set([...formData.rooms, ...phase2Rooms]),
                                )
                              : formData.rooms.filter(
                                  (r: string) =>
                                    !phase2Rooms.includes(r) ||
                                    (isManagerRoomEdit && originalRooms.has(r)),
                                ),
                          );
                        }}
                        size="small"
                      />
                      <Typography sx={{ fontWeight: 600 }}>
                        SONCHAFA (6)
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: 1,
                      }}
                    >
                      {phase2Rooms.map((room) => (
                        <Box
                          key={room}
                          sx={{ display: "flex", alignItems: "center" }}
                        >
                          <Checkbox
                            checked={formData.rooms.includes(room)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              if (
                                !checked &&
                                isManagerRoomEdit &&
                                originalRooms.has(room)
                              ) {
                                return;
                              }
                              updateField(
                                "rooms",
                                checked
                                  ? [...formData.rooms, room]
                                  : formData.rooms.filter(
                                      (r: string) => r !== room,
                                    ),
                              );
                            }}
                            disabled={
                              isReadOnly ||
                              (isManagerRoomEdit && originalRooms.has(room))
                            }
                            size="small"
                          />
                          <ListItemText
                            primary={room.replace(/^[^-]+-/, "")}
                            sx={{ display: "inline" }}
                          />
                        </Box>
                      ))}
                    </Box>
                  </Box>
                  <Divider sx={{ my: 1 }} />
                  {/* Others group */}
                  <Box>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                      <Checkbox
                        disabled={isReadOnly}
                        checked={othersRooms.every((r) =>
                          formData.rooms.includes(r),
                        )}
                        indeterminate={
                          othersRooms.some((r) => formData.rooms.includes(r)) &&
                          !othersRooms.every((r) => formData.rooms.includes(r))
                        }
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateField(
                            "rooms",
                            checked
                              ? Array.from(
                                  new Set([...formData.rooms, ...othersRooms]),
                                )
                              : formData.rooms.filter(
                                  (r: string) =>
                                    !othersRooms.includes(r) ||
                                    (isManagerRoomEdit && originalRooms.has(r)),
                                ),
                          );
                        }}
                        size="small"
                      />
                      <Typography sx={{ fontWeight: 600 }}>
                        Others (40)
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(5, 1fr)",
                        gap: 1,
                        maxHeight: 180,
                        overflowY: "auto",
                      }}
                    >
                      {othersRooms.map((room) => (
                        <Box
                          key={room}
                          sx={{ display: "flex", alignItems: "center" }}
                        >
                          <Checkbox
                            checked={formData.rooms.includes(room)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              if (
                                !checked &&
                                isManagerRoomEdit &&
                                originalRooms.has(room)
                              ) {
                                return;
                              }
                              updateField(
                                "rooms",
                                checked
                                  ? [...formData.rooms, room]
                                  : formData.rooms.filter(
                                      (r: string) => r !== room,
                                    ),
                              );
                            }}
                            disabled={
                              isReadOnly ||
                              (isManagerRoomEdit && originalRooms.has(room))
                            }
                            size="small"
                          />
                          <ListItemText
                            primary={room.replace(/^[^-]+-/, "")}
                            sx={{ display: "inline" }}
                          />
                        </Box>
                      ))}
                    </Box>
                  </Box>
                </Box>
              </Popover>
              {roomsSummary}
                </>
              )}
              <Box>
                <Box sx={sectionBodySx}>
                  <Box
                    sx={{
                      display: "flex",
                      width: "100%",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        width: "100%",
                        maxWidth: 380,
                        background: isFromEnquiry
                          ? "linear-gradient(180deg, rgba(114,102,240,0.09), rgba(28,200,200,0.08))"
                          : "#f0f4ff",
                        borderRadius: 999,
                        border: isFromEnquiry
                          ? "1px solid rgba(114,102,240,0.45)"
                          : "none",
                        boxShadow: isFromEnquiry
                          ? "0 0 0 1px rgba(114,102,240,0.12)"
                          : "0 2px 8px rgba(39,48,66,0.06)",
                        p: 0.5,
                      }}
                    >
                      {(["Enquiry", "Booking"] as const).map((option) => {
                        const isSelected = formData.eventSource === option;

                        return (
                          <Box
                            key={option}
                            component="button"
                            type="button"
                            role="button"
                            aria-pressed={isSelected}
                            disabled={isManagerRoomEdit || isReadOnly}
                            onClick={() => updateField("eventSource", option)}
                            sx={{
                              flex: 1,
                              textAlign: "center",
                              py: 1,
                              cursor: "pointer",
                              borderRadius: 999,
                              transition: "all 0.2s",
                              fontWeight: 800,
                              fontSize: "1rem",
                              letterSpacing: 0.2,
                              color: isSelected ? "#fff" : "var(--text)",
                              background: isSelected
                                ? "linear-gradient(90deg, var(--brand), var(--brand-deep))"
                                : "rgba(18, 8, 8, 0.06)",
                              border: isSelected
                                ? "none"
                                : "1px solid rgba(18, 8, 8, 0.12)",
                              boxShadow: isSelected
                                ? "0 8px 24px rgba(212, 160, 59, 0.18)"
                                : "none",
                              appearance: "none",
                              fontFamily: "inherit",
                            }}
                          >
                            {option}
                          </Box>
                        );
                      })}
                    </Box>
                  </Box>
                </Box>
              </Box>
            </Stack>
            </fieldset>
            <Stack
                direction="row"
                spacing={1.5}
                justifyContent="flex-end"
                sx={{
                  mt: 2,
                  pt: 1.5,
                  borderTop: isFromEnquiry
                    ? "1.5px solid rgba(114,102,240,0.35)"
                    : "1.5px solid rgba(39,48,66,0.12)",
                }}
              >
                {isReadOnly ? (
                  <Button
                    variant="outlined"
                    type="button"
                    startIcon={<ArrowLeft size={16} />}
                    onClick={() => navigate(-1)}
                    sx={{
                      px: 2.25,
                      py: 0.9,
                      borderRadius: 2,
                      fontWeight: 700,
                      textTransform: "none",
                      background: "rgba(255,255,255,0.72)",
                      borderColor: "rgba(143,99,31,0.35)",
                      "&:hover": {
                        background: "rgba(212,160,23,0.1)",
                        borderColor: "var(--brand)",
                      },
                    }}
                  >
                    Back
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outlined"
                      color="secondary"
                      type="button"
                      startIcon={<X size={16} />}
                      onClick={() => navigate(-1)}
                      sx={{
                        px: 2.25,
                        py: 0.9,
                        borderRadius: 2,
                        fontWeight: 700,
                        textTransform: "none",
                        background: "rgba(255,255,255,0.72)",
                        borderColor: "rgba(143,99,31,0.35)",
                        "&:hover": {
                          background: "rgba(212,160,23,0.1)",
                          borderColor: "var(--brand)",
                        },
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      color="primary"
                      type="submit"
                      startIcon={<Save size={16} />}
                      sx={{
                        px: 2.5,
                        py: 0.9,
                        borderRadius: 2,
                        fontWeight: 800,
                        textTransform: "none",
                        boxShadow: "0 8px 18px rgba(166,120,12,0.22)",
                        transition: "transform 0.18s ease, box-shadow 0.18s ease",
                        "&:hover": {
                          transform: "translateY(-1px)",
                          boxShadow: "0 10px 20px rgba(166,120,12,0.28)",
                        },
                      }}
                    >
                      {isManagerRoomEdit
                        ? "Save Rooms"
                        : mode === "edit"
                          ? "Update"
                          : "Create"}
                    </Button>
                  </>
                )}
              </Stack>
          </CardContent>
        </Card>
      </form>
    </Box>
  );
}
