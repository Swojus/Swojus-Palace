import React from "react";
import { EnquiryCard, DateRangeFilter } from "../components";
import { Users } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import SearchFilter from "../components/SearchFilter";
import apiFetch from "../utils/api";
import { useAuth } from "../AuthContext";

function getEnquiryActivityTime(record: {
  createdAt?: string;
  updatedAt?: string;
}) {
  const timestamp = Date.parse(record.updatedAt ?? record.createdAt ?? "");
  return Number.isNaN(timestamp) ? null : timestamp;
}

export function EnquiryListScreen() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toLocalIsoDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  const [searchParams, setSearchParams] = useSearchParams();
  const [fromDate, setFromDate] = React.useState<Date | null>(null);
  const [toDate, setToDate] = React.useState<Date | null>(null);
  const [search, setSearch] = React.useState("");
  const [showConvertedToast, setShowConvertedToast] = React.useState(false);
  const [events, setEvents] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [deleteTarget, setDeleteTarget] = React.useState<null | {
    id: string;
    eventType: string;
    customerName?: string;
  }>(null);

  const handleDeleteRequest = (
    eventId?: string,
    eventType?: string,
    customerName?: string,
  ) => {
    if (!eventId) return;
    setDeleteTarget({
      id: eventId,
      eventType: eventType ?? "Enquiry",
      customerName,
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;

    void apiFetch(`/api/events/${deleteTarget.id}`, { method: "DELETE" })
      .then((response) => {
        if (!response.ok) throw new Error("Delete failed");
        setEvents((prev) =>
          prev.filter((item) => (item.id ?? item._id) !== deleteTarget.id),
        );
        setDeleteTarget(null);
      })
      .catch(() => {
        setDeleteTarget(null);
      });
  };

  React.useEffect(() => {
    if (searchParams.get("refresh")) {
      setShowConvertedToast(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);

    void apiFetch(`/api/events`, { method: "GET" })
      .then((r) => r.json())
      .then((data) => {
        if (!mounted) return;
        setEvents(Array.isArray(data) ? data : []);
      })
      .catch(() => setEvents([]))
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const enquiries = events
    .filter((record) => {
      const recordId = record.id ?? record._id;
      const recordDate = record.eventDate;
      if (record.eventSource !== "Enquiry") return false;
      if (recordDate) {
        const recordDateKey = recordDate.slice(0, 10);
        if (fromDate) {
          const fromKey = toLocalIsoDate(fromDate);
          if (recordDateKey < fromKey) return false;
        }
        if (toDate) {
          const toKey = toLocalIsoDate(toDate);
          if (recordDateKey > toKey) return false;
        }
      }
      if (!search) return true;
      const haystack =
        `${record.customerName ?? ""} ${record.phone ?? ""} ${record.eventType ?? ""}`.toLowerCase();
      return (
        haystack.includes(search.toLowerCase()) ||
        String(recordId ?? "")
          .toLowerCase()
          .includes(search.toLowerCase())
      );
    })
    .sort((a, b) => {
      const timeA = getEnquiryActivityTime(a);
      const timeB = getEnquiryActivityTime(b);
      if (timeA === null) return timeB === null ? 0 : 1;
      if (timeB === null) return -1;
      return timeB - timeA;
    });

  const activeCount = enquiries.length;
  const showLoader = loading && events.length === 0;
  const showEmptyState = !loading && enquiries.length === 0;

  return (
    <Box sx={{ maxWidth: 480, mx: "auto", mt: 2, px: 1 }}>
      <Card
        elevation={3}
        sx={{
          mb: 1.5,
          borderRadius: 4,
          boxShadow: "0 4px 24px rgba(39,48,66,0.08)",
        }}
      >
        <CardContent sx={{ py: 1.5, px: 2 }}>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography
              variant="h5"
              fontWeight={800}
              color="primary"
              sx={{ letterSpacing: 0.5 }}
            >
              Enquiries
            </Typography>
            <Chip
              icon={<Users size={18} />}
              color="primary"
              label={`${activeCount} Active`}
              sx={{
                fontWeight: 700,
                fontSize: "1rem",
                px: 1.5,
                borderRadius: 2,
              }}
            />
          </Stack>
        </CardContent>
      </Card>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mb: 1.5 }}>
        <Box sx={{ width: "100%", mb: 0.5 }}>
          <DateRangeFilter
            onFilter={(from, to) => {
              setFromDate(from);
              setToDate(to);
            }}
          />
        </Box>
        <Box sx={{ width: "100%", mt: 0 }}>
          <SearchFilter
            value={search}
            onChange={setSearch}
            placeholder="Search name/phone"
            className="modern-search"
            sx={{ mb: 0 }}
          />
        </Box>
      </Box>

      {showLoader ? (
        <Card elevation={1} sx={{ borderRadius: 4, py: 4 }}>
          <CardContent>
            <Typography color="text.secondary" align="center">
              Loading enquiries...
            </Typography>
          </CardContent>
        </Card>
      ) : showEmptyState ? (
        <Card elevation={1} sx={{ borderRadius: 4, py: 4 }}>
          <CardContent>
            <Typography color="text.secondary" align="center">
              No enquiries found.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Stack spacing={1.2}>
          {enquiries.map((enquiry) => {
            const enquiryId = enquiry.id ?? enquiry._id;
            return (
              <EnquiryCard
                key={String(enquiryId ?? "")}
                enquiry={{ ...enquiry, id: String(enquiryId ?? "") }}
                onConvert={() =>
                  navigate(
                    `/events/new?enquiryId=${encodeURIComponent(String(enquiryId ?? ""))}&asEdit=1`,
                  )
                }
                {...(isAdmin
                  ? {
                      onDelete: () =>
                        handleDeleteRequest(
                          enquiry.id ?? enquiry._id,
                          enquiry.eventType,
                          enquiry.customerName,
                        ),
                    }
                  : {})}
              />
            );
          })}
        </Stack>
      )}

      <Snackbar
        open={showConvertedToast}
        autoHideDuration={2400}
        onClose={() => setShowConvertedToast(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setShowConvertedToast(false)}
          severity="success"
          variant="filled"
          sx={{ width: "100%", fontWeight: 700 }}
        >
          Converted successfully.
        </Alert>
      </Snackbar>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            borderRadius: 4,
            boxShadow: "0 12px 32px rgba(39,48,66,0.14)",
          },
        }}
      >
        <DialogTitle sx={{ px: 2, pt: 1.75, pb: 1 }}>
          Delete Enquiry
        </DialogTitle>
        <DialogContent sx={{ px: 2, pt: 1, pb: 1.5 }}>
          <Typography variant="body1" color="text.secondary">
            Are you sure you want to delete this enquiry?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {deleteTarget?.customerName || "Customer"} — {deleteTarget?.eventType}
          </Typography>
        </DialogContent>
        <DialogActions
          sx={{
            px: 2,
            pb: 2,
            pt: 0.5,
            justifyContent: "flex-end",
            gap: 1,
          }}
        >
          <Button
            variant="outlined"
            color="secondary"
            onClick={() => setDeleteTarget(null)}
            sx={{ px: 2.25, py: 0.8, borderRadius: 2, fontWeight: 700 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmDelete}
            sx={{ px: 2.25, py: 0.8, borderRadius: 2, fontWeight: 700 }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
