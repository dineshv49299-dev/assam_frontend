"use client";

import { Modal, Switch, Select, Input, message, Image } from "antd";
import { Button } from "@/components/ui/button";
import { X, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import api from "@/lib/api";

interface SurveyPhoto {
  file?: File | null;
  title: string;
  description: string;
  image?: any; // existing image
}

interface Props {
  open: boolean;
  survey: any;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function EditSurveyModal({
  open,
  survey,
  onClose,
  onSuccess,
}: Props) {
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<any>({
    Power_Available: false,
    Network_Available: false,
    site_condition: "Good",
    site_description: "",
    GPS_Latitude: "",
    GPS_Longitude: "",
    Remarks: "",
    airtel_signal: 0,
    jio_signal: 0,
    state: "Raised",
    survey_photo: [],
  });

  /* 🔁 Prefill data */
  useEffect(() => {
    if (survey) {
      setForm({
        Power_Available: survey.Power_Available,
        Network_Available: survey.Network_Available,
        site_condition: survey.site_condition,
        site_description: survey.site_description,
        GPS_Latitude: survey.GPS_Latitude || "",
        GPS_Longitude: survey.GPS_Longitude || "",
        Remarks: survey.Remarks,
        airtel_signal: survey.airtel_signal,
        jio_signal: survey.jio_signal,
        state: survey.state,
        survey_photo:
          survey.survey_photo?.map((p: any) => ({
            title: p.title,
            description: p.description,
            image: p.image,
            file: null,
          })) || [],
      });
    }
  }, [survey]);

  /* 📸 Photo Helpers */
  const addPhoto = () =>
    setForm((p: any) => ({
      ...p,
      survey_photo: [
        ...p.survey_photo,
        { file: null, title: "", description: "" },
      ],
    }));

  const updatePhoto = (index: number, field: string, value: any) => {
    const updated = [...form.survey_photo];
    updated[index][field] = value;
    setForm({ ...form, survey_photo: updated });
  };

  const removePhoto = (index: number) => {
    const updated = form.survey_photo.filter(
      (_: any, i: number) => i !== index,
    );
    setForm({ ...form, survey_photo: updated });
  };

  /* 🚀 Submit Update */
  const handleUpdate = async () => {
    setSubmitting(true);
    try {
      let newUploadedIds: number[] = [];

      // Upload new files
      const newFiles = form.survey_photo.filter((p: any) => p.file);

      if (newFiles.length > 0) {
        const fd = new FormData();
        newFiles.forEach((p: any) => fd.append("files", p.file));

        const uploadRes = await api.post("/upload", fd);
        newUploadedIds = uploadRes.data.map((img: any) => img.id);
      }

      // Build final photo payload
      let uploadIndex = 0;

      const finalPhotos = form.survey_photo.map((p: any) => {
        if (p.file) {
          const imageId = newUploadedIds[uploadIndex++];
          return {
            title: p.title,
            description: p.description,
            image: imageId,
          };
        } else {
          return {
            title: p.title,
            description: p.description,
            image: p.image?.id,
          };
        }
      });

      await api.put(`/surveys/${survey.documentId}`, {
        data: {
          Power_Available: form.Power_Available,
          Network_Available: form.Network_Available,
          site_condition: form.site_condition,
          site_description: form.site_description,
          GPS_Latitude: parseFloat(form.GPS_Latitude) || null,
          GPS_Longitude: parseFloat(form.GPS_Longitude) || null,
          Remarks: form.Remarks,
          airtel_signal: form.airtel_signal,
          jio_signal: form.jio_signal,
          state: form.state,
          survey_photo: finalPhotos,
        },
      });

      message.success("Survey updated successfully");
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error(err);
      message.error("Failed to update survey");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Edit Survey"
      open={open}
      onCancel={onClose}
      footer={null}
      centered
    >
      <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-2">
        {/* Power */}
        <div className="flex justify-between">
          <span>Power Available</span>
          <Switch
            checked={form.Power_Available}
            onChange={(v) => setForm({ ...form, Power_Available: v })}
          />
        </div>

        {/* Network */}
        <div className="flex justify-between">
          <span>Network Available</span>
          <Switch
            checked={form.Network_Available}
            onChange={(v) => setForm({ ...form, Network_Available: v })}
          />
        </div>

        {/* Site Condition */}
        <Select
          value={form.site_condition}
          style={{ width: "100%" }}
          onChange={(v) => setForm({ ...form, site_condition: v })}
        >
          <Select.Option value="Good">Good</Select.Option>
          <Select.Option value="Average">Average</Select.Option>
          <Select.Option value="Poor">Poor</Select.Option>
        </Select>

        {/* Description */}
        <Input.TextArea
          rows={3}
          value={form.site_description}
          onChange={(e) =>
            setForm({ ...form, site_description: e.target.value })
          }
        />

        {/* GPS */}
        <div className="grid grid-cols-2 gap-3">
          <Input
            value={form.GPS_Latitude}
            onChange={(e) => setForm({ ...form, GPS_Latitude: e.target.value })}
          />
          <Input
            value={form.GPS_Longitude}
            onChange={(e) =>
              setForm({ ...form, GPS_Longitude: e.target.value })
            }
          />
        </div>

        {/* State */}
        <Select
          value={form.state}
          style={{ width: "100%" }}
          onChange={(v) => setForm({ ...form, state: v })}
        >
          <Select.Option value="Raised">Raised</Select.Option>
          <Select.Option value="Completed">Completed</Select.Option>
        </Select>

        {/* Photos */}
        {form.survey_photo.map((p: any, i: number) => (
          <div key={i} className="border rounded p-3 bg-gray-50">
            <Input
              value={p.title}
              onChange={(e) => updatePhoto(i, "title", e.target.value)}
              placeholder="Title"
            />

            <Input
              value={p.description}
              onChange={(e) => updatePhoto(i, "description", e.target.value)}
              placeholder="Description"
            />

            {p.image?.url && (
              <Image
                src={`${process.env.NEXT_PUBLIC_BACKEND_URL}${p.image.url}`}
                width={80}
                className="mt-2"
              />
            )}

            <input
              type="file"
              onChange={(e) =>
                updatePhoto(i, "file", e.target.files?.[0] || null)
              }
            />

            <X
              className="text-red-500 cursor-pointer mt-2"
              onClick={() => removePhoto(i)}
            />
          </div>
        ))}

        <Button onClick={addPhoto} variant="outline">
          <Plus className="w-4 h-4 mr-1" />
          Add Photo
        </Button>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={handleUpdate}
          disabled={submitting}
          className="bg-indigo-500 text-white"
        >
          {submitting ? "Updating..." : "Update Survey"}
        </Button>
      </div>
    </Modal>
  );
}
