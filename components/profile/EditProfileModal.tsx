// "use client";

// import React, { useEffect, useState } from "react";
// import { Modal, Input, Upload, message, Spin } from "antd";
// import { UploadOutlined, DeleteOutlined } from "@ant-design/icons";
// import { Button } from "@/components/ui/button";
// import axios from "axios";
// import api from "@/lib/api";

// interface Props {
//   open: boolean;
//   onClose: () => void;
//   profile: any;
//   onUpdated: (updatedProfile: any) => void;
// }

// export default function EditProfileModal({
//   open,
//   onClose,
//   profile,
//   onUpdated,
// }: Props) {
//   const API_URL = process.env.NEXT_PUBLIC_API_URL;
//   const token =
//     typeof window !== "undefined" ? localStorage.getItem("token") : null;

//   const [loading, setLoading] = useState(false);
//   const [photoFile, setPhotoFile] = useState<File | null>(null);
//   const [removePhoto, setRemovePhoto] = useState(false);

//   const [form, setForm] = useState<any>({
//     Full_Name: "",
//     Phone_Number: "",
//     State: "",
//     District: "",
//     Assembly: "",
//     Village: "",
//     Father_Name: "",
//     Mother_Name: "",
//     Bank_or_UPI: "",
//     Pincode: "",
//     address: "",
//   });

//   /* -------------------- LOAD PROFILE -------------------- */
//   useEffect(() => {
//     if (!profile) return;

//     setForm({
//       Full_Name: profile.Full_Name || "",
//       Phone_Number: profile.Phone_Number || "",
//       State: profile.State || "",
//       District: profile.District || "",
//       Assembly: profile.Assembly || "",
//       Village: profile.Village || "",
//       Father_Name: profile.Father_Name || "",
//       Mother_Name: profile.Mother_Name || "",
//       Bank_or_UPI: profile.Bank_or_UPI || "",
//       Pincode: profile.Pincode || "",
//       address: profile.address || "",
//     });

//     setPhotoFile(null);
//     setRemovePhoto(false);
//   }, [profile]);

//   /* -------------------- SUBMIT -------------------- */
//   const handleSubmit = async () => {
//     try {
//       setLoading(true);

//       // Case 1: No photo changes - use simple JSON body
//       if (!photoFile && !removePhoto) {
//         const response = await axios.put(
//           `${API_URL}/app-users/${profile.documentId}`,
//           {
//             data: {
//               Full_Name: form.Full_Name,
//               Phone_Number: form.Phone_Number,
//               State: form.State,
//               District: form.District,
//               Assembly: form.Assembly,
//               Village: form.Village,
//               Father_Name: form.Father_Name,
//               Mother_Name: form.Mother_Name,
//               Bank_or_UPI: form.Bank_or_UPI,
//               Pincode: form.Pincode,
//               address: form.address,
//             },
//           },
//           {
//             headers: {
//               Authorization: `Bearer ${token}`,
//               "Content-Type": "application/json",
//             },
//           },
//         );

//         message.success("Profile updated successfully");
//         onUpdated(response.data.data);
//         onClose();
//         return;
//       }

//       // Case 2: Photo upload or removal - use FormData
//       const formData = new FormData();

//       const dataPayload: any = {
//         Full_Name: form.Full_Name,
//         Phone_Number: form.Phone_Number,
//         State: form.State,
//         District: form.District,
//         Assembly: form.Assembly,
//         Village: form.Village,
//         Father_Name: form.Father_Name,
//         Mother_Name: form.Mother_Name,
//         Bank_or_UPI: form.Bank_or_UPI,
//         Pincode: form.Pincode,
//         address: form.address,
//       };

//       if (removePhoto) {
//         dataPayload.Photo = null; // or [] if multiple media
//       }

//       formData.append("data", JSON.stringify(dataPayload));

//       if (photoFile) {
//         formData.append("files.Photo", photoFile); // make sure field name matches
//       }

//       const response = await axios.put(
//         `${API_URL}/app-users/${profile.documentId}`,
//         formData,
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//           },
//         },
//       );

//       message.success("Profile updated successfully");
//       onUpdated(response.data.data);
//       onClose();
//     } catch (err: any) {
//       console.error("Update error:", err);

//       let errorMsg = "Update failed";

//       if (err?.response?.data?.error?.message) {
//         errorMsg = err.response.data.error.message;
//       } else if (err?.response?.data?.error?.details?.errors?.[0]?.message) {
//         errorMsg = err.response.data.error.details.errors[0].message;
//       }

//       message.error(errorMsg);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const existingPhoto = profile?.Photo?.[0];

//   return (
//     <Modal
//       open={open}
//       onCancel={onClose}
//       footer={null}
//       title="Edit Profile"
//       width={800}
//     >
//       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//         <Input
//           placeholder="Full Name"
//           value={form.Full_Name}
//           onChange={(e) => setForm({ ...form, Full_Name: e.target.value })}
//         />
//         <div></div>

//         <Input
//           placeholder="Phone Number"
//           value={form.Phone_Number}
//           onChange={(e) => setForm({ ...form, Phone_Number: e.target.value })}
//         />

//         <Input
//           placeholder="State"
//           value={form.State}
//           onChange={(e) => setForm({ ...form, State: e.target.value })}
//         />

//         <Input
//           placeholder="District"
//           value={form.District}
//           onChange={(e) => setForm({ ...form, District: e.target.value })}
//         />

//         <Input
//           placeholder="Assembly"
//           value={form.Assembly}
//           onChange={(e) => setForm({ ...form, Assembly: e.target.value })}
//         />

//         <Input
//           placeholder="Village"
//           value={form.Village}
//           onChange={(e) => setForm({ ...form, Village: e.target.value })}
//         />

//         <Input
//           placeholder="Father Name"
//           value={form.Father_Name}
//           onChange={(e) => setForm({ ...form, Father_Name: e.target.value })}
//         />

//         <Input
//           placeholder="Mother Name"
//           value={form.Mother_Name}
//           onChange={(e) => setForm({ ...form, Mother_Name: e.target.value })}
//         />

//         <Input
//           placeholder="Bank / UPI"
//           value={form.Bank_or_UPI}
//           onChange={(e) => setForm({ ...form, Bank_or_UPI: e.target.value })}
//         />

//         <Input
//           placeholder="Pincode"
//           value={form.Pincode}
//           onChange={(e) => setForm({ ...form, Pincode: e.target.value })}
//         />

//         <div className="md:col-span-2">
//           <Input.TextArea
//             rows={3}
//             placeholder="Address"
//             value={form.address}
//             onChange={(e) => setForm({ ...form, address: e.target.value })}
//           />
//         </div>

//         {/* PHOTO SECTION */}
//         <div className="md:col-span-2 mt-4">
//           <label className="block text-sm font-medium mb-2">
//             Profile Photo
//           </label>
//           <div className="flex items-center gap-4">
//             {/* Existing Photo */}
//             {existingPhoto && !photoFile && !removePhoto && (
//               <div className="relative">
//                 <img
//                   src={`http://172.30.0.200:1335${existingPhoto.formats?.thumbnail?.url || existingPhoto.url}`}
//                   alt="Profile"
//                   className="w-28 h-28 rounded-full object-cover border-2 border-gray-200"
//                 />
//                 <button
//                   onClick={() => setRemovePhoto(true)}
//                   className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full shadow-md transition"
//                   title="Remove photo"
//                 >
//                   <DeleteOutlined className="text-xs" />
//                 </button>
//               </div>
//             )}

//             {/* New Photo Preview */}
//             {photoFile && (
//               <div className="relative">
//                 <img
//                   src={URL.createObjectURL(photoFile)}
//                   alt="Preview"
//                   className="w-28 h-28 rounded-full object-cover border-2 border-green-300"
//                 />
//                 <button
//                   onClick={() => setPhotoFile(null)}
//                   className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full shadow-md transition"
//                   title="Cancel upload"
//                 >
//                   <DeleteOutlined className="text-xs" />
//                 </button>
//               </div>
//             )}

//             {/* No photo state */}
//             {!existingPhoto && !photoFile && (
//               <div className="w-28 h-28 rounded-full bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center">
//                 <span className="text-gray-400 text-sm">No photo</span>
//               </div>
//             )}

//             {/* Upload Button */}
//             <div className="flex flex-col gap-2">
//               <Upload
//                 beforeUpload={(file) => {
//                   // Validate file type
//                   const isImage = file.type.startsWith("image/");
//                   if (!isImage) {
//                     message.error("You can only upload image files!");
//                     return false;
//                   }

//                   // Validate file size (5MB max)
//                   const isLt5M = file.size / 1024 / 1024 < 5;
//                   if (!isLt5M) {
//                     message.error("Image must be smaller than 5MB!");
//                     return false;
//                   }

//                   setPhotoFile(file);
//                   setRemovePhoto(false);
//                   return false;
//                 }}
//                 showUploadList={false}
//                 accept="image/*"
//               >
//                 <Button className="bg-green-600 hover:bg-green-700 text-white">
//                   <UploadOutlined /> {photoFile ? "Change" : "Upload"} Photo
//                 </Button>
//               </Upload>

//               {removePhoto && (
//                 <Button
//                   variant="outline"
//                   size="sm"
//                   onClick={() => {
//                     setRemovePhoto(false);
//                     setPhotoFile(null);
//                   }}
//                   className="text-blue-600"
//                 >
//                   Cancel Removal
//                 </Button>
//               )}
//             </div>
//           </div>

//           {removePhoto && existingPhoto && !photoFile && (
//             <p className="text-sm text-red-600 mt-2">
//               ⚠️ Photo will be removed after saving
//             </p>
//           )}
//         </div>
//       </div>

//       {/* Footer */}
//       <div className="flex justify-end gap-2 mt-8 pt-4 border-t">
//         <Button variant="outline" onClick={onClose}>
//           Cancel
//         </Button>
//         <Button
//           className="bg-blue-600 hover:bg-blue-700 text-white"
//           onClick={handleSubmit}
//           disabled={loading}
//         >
//           {loading ? (
//             <>
//               <Spin size="small" className="mr-2" />
//               Saving...
//             </>
//           ) : (
//             "Save Changes"
//           )}
//         </Button>
//       </div>
//     </Modal>
//   );
// }

"use client";

import React, { useEffect, useState } from "react";
import { Modal, Input, Upload, message, Spin } from "antd";
import { UploadOutlined, DeleteOutlined } from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import axios from "axios";
import api from "@/lib/api";

interface Props {
  open: boolean;
  onClose: () => void;
  profile: any;
  onUpdated: (updatedProfile: any) => void;
}

export default function EditProfileModal({
  open,
  onClose,
  profile,
  onUpdated,
}: Props) {
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const [loading, setLoading] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);

  const [form, setForm] = useState<any>({
    Full_Name: "",
    Phone_Number: "",
    State: "",
    District: "",
    Assembly: "",
    Village: "",
    Father_Name: "",
    Mother_Name: "",
    Bank_or_UPI: "",
    Pincode: "",
    address: "",
  });

  /* ---------------- LOAD PROFILE ---------------- */
  useEffect(() => {
    if (!profile) return;

    setForm({
      Full_Name: profile.Full_Name || "",
      Phone_Number: profile.Phone_Number || "",
      State: profile.State || "",
      District: profile.District || "",
      Assembly: profile.Assembly || "",
      Village: profile.Village || "",
      Father_Name: profile.Father_Name || "",
      Mother_Name: profile.Mother_Name || "",
      Bank_or_UPI: profile.Bank_or_UPI || "",
      Pincode: profile.Pincode || "",
      address: profile.address || "",
    });

    setPhotoFile(null);
    setRemovePhoto(false);
  }, [profile]);

  /* ---------------- SUBMIT ---------------- */
  const handleSubmit = async () => {
    if (!profile?.documentId) return;

    try {
      setLoading(true);

      let photoDocumentIds: string[] | null = null;

      if (photoFile) {
        const uploadForm = new FormData();
        uploadForm.append("files", photoFile);

        const uploadRes = await axios.post(`${API_URL}/upload`, uploadForm, {
          headers: { Authorization: `Bearer ${token}` },
        });

        photoDocumentIds = [uploadRes.data[0].id];
      }

      const finalPayload: any = {
        Full_Name: form.Full_Name,
        Phone_Number: form.Phone_Number,
        State: form.State,
        District: form.District,
        Assembly: form.Assembly,
        Village: form.Village,
        Father_Name: form.Father_Name,
        Mother_Name: form.Mother_Name,
        Bank_or_UPI: form.Bank_or_UPI,
        Pincode: form.Pincode,
        address: form.address,
      };

      if (photoDocumentIds) {
        finalPayload.Photo = photoDocumentIds;
      }

      if (removePhoto) {
        finalPayload.Photo = [];
      }

      //   const response = await axios.put(
      //     `${API_URL}/app-users/${profile.documentId}`,
      //     { data: finalPayload },
      //     {
      //       headers: { Authorization: `Bearer ${token}` },
      //     },
      //   );

      const response = await api.put(`/app-users/${profile.documentId}`, {
        data: finalPayload,
      });

      message.success("Profile updated successfully");
      onUpdated(response.data.data);
      onClose();
    } catch (err: any) {
      console.error("Update error:", err);

      message.error(
        err?.response?.data?.error?.message || "Profile update failed",
      );
    } finally {
      setLoading(false);
    }
  };

  const existingPhoto = profile?.Photo?.[0];

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title="Edit Profile"
      width={800}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          placeholder="Full Name"
          value={form.Full_Name}
          onChange={(e) => setForm({ ...form, Full_Name: e.target.value })}
        />

        <Input
          placeholder="Phone Number"
          value={form.Phone_Number}
          onChange={(e) => setForm({ ...form, Phone_Number: e.target.value })}
        />

        <Input
          placeholder="State"
          value={form.State}
          onChange={(e) => setForm({ ...form, State: e.target.value })}
        />

        <Input
          placeholder="District"
          value={form.District}
          onChange={(e) => setForm({ ...form, District: e.target.value })}
        />

        <Input
          placeholder="Assembly"
          value={form.Assembly}
          onChange={(e) => setForm({ ...form, Assembly: e.target.value })}
        />

        <Input
          placeholder="Village"
          value={form.Village}
          onChange={(e) => setForm({ ...form, Village: e.target.value })}
        />

        <Input
          placeholder="Father Name"
          value={form.Father_Name}
          onChange={(e) => setForm({ ...form, Father_Name: e.target.value })}
        />

        <Input
          placeholder="Mother Name"
          value={form.Mother_Name}
          onChange={(e) => setForm({ ...form, Mother_Name: e.target.value })}
        />

        <Input
          placeholder="Bank / UPI"
          value={form.Bank_or_UPI}
          onChange={(e) => setForm({ ...form, Bank_or_UPI: e.target.value })}
        />

        <Input
          placeholder="Pincode"
          value={form.Pincode}
          onChange={(e) => setForm({ ...form, Pincode: e.target.value })}
        />

        <div className="md:col-span-2">
          <Input.TextArea
            rows={3}
            placeholder="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </div>

        {/* PHOTO SECTION */}
        <div className="md:col-span-2 mt-4">
          <label className="block text-sm font-medium mb-2">
            Profile Photo
          </label>

          <div className="flex items-center gap-4">
            {existingPhoto && !photoFile && !removePhoto && (
              <div className="relative">
                <img
                  src={`${API_URL.replace("/api", "")}${existingPhoto.url}`}
                  className="w-28 h-28 rounded-full object-cover border"
                  alt="Profile"
                />
                <button
                  onClick={() => setRemovePhoto(true)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full"
                >
                  <DeleteOutlined />
                </button>
              </div>
            )}

            {photoFile && (
              <div className="relative">
                <img
                  src={URL.createObjectURL(photoFile)}
                  className="w-28 h-28 rounded-full object-cover border"
                  alt="Preview"
                />
                <button
                  onClick={() => setPhotoFile(null)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full"
                >
                  <DeleteOutlined />
                </button>
              </div>
            )}

            <Upload
              beforeUpload={(file) => {
                if (!file.type.startsWith("image/")) {
                  message.error("Only image files allowed");
                  return false;
                }

                if (file.size / 1024 / 1024 > 5) {
                  message.error("Max size 5MB");
                  return false;
                }

                setPhotoFile(file);
                setRemovePhoto(false);
                return false;
              }}
              showUploadList={false}
            >
              <Button className="bg-green-600 text-white">
                <UploadOutlined /> Upload Photo
              </Button>
            </Upload>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-6 border-t pt-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>

        <Button
          className="bg-blue-600 text-white"
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? <Spin size="small" /> : "Save Changes"}
        </Button>
      </div>
    </Modal>
  );
}
