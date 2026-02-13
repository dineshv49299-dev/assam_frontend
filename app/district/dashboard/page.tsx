"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, Spin, Skeleton } from "antd";
import api from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart3,
  FileSpreadsheet,
  ClipboardList,
  MapPin,
} from "lucide-react";

export default function DistrictCoordinatorDashboardPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [district, setDistrict] = useState<any>(null);
  const [assemblies, setAssemblies] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalAssemblies: 0,
    totalLocations: 0,
    totalSurveys: 0,
    raisedSurveys: 0,
    totalBoqs: 0,
    raisedBoqs: 0,
    totalInCameras: 0,
    installedInCameras: 0,
    totalOutCameras: 0,
    installedOutCameras: 0,
  });

  // 🧩 1. Fetch Logged-in User
  const getUser = async () => {
    try {
      const res = await api.get("/users/me?populate=*");
      return res.data;
    } catch (err) {
      console.error("Failed to fetch user:", err);
      toast({
        variant: "destructive",
        title: "Error fetching user",
        description: "Unable to load user info.",
      });
      return null;
    }
  };

  // 🧩 2. Fetch Dashboard Data
  const fetchDashboardData = async (districtId: string) => {
    try {
      setLoading(true);

      // ✅ Fetch district data
      const distRes = await api.get(`/districts/${districtId}`);
      setDistrict(distRes.data.data);

      // ✅ Fetch all data from your optimized backend endpoint
      const dashRes = await api.get(`/dashboard/district/${districtId}`);
      const d = dashRes.data?.data || {};

      // ✅ Fetch assembly breakdowns using your batch /dashboard/assemblies
      const asmRes = await api.get("/dashboard/assemblies");
      const filteredAssemblies =
        asmRes.data?.data?.filter(
          (a: any) => a.district === distRes.data.data.district_name,
        ) || [];

      setAssemblies(filteredAssemblies);

      // ✅ Fill summary from backend
      setSummary({
        totalAssemblies: d.totalAssemblies || filteredAssemblies.length,
        totalLocations: d.totalLocations || 0,
        totalSurveys: d.totalSurveys || 0,
        raisedSurveys: d.raisedSurveys || 0,
        totalBoqs: d.totalBoqs || 0,
        raisedBoqs: d.raisedBoqs || 0,
        totalInCameras: d.totalInCameras || 0,
        installedInCameras: d.installedInCameras || 0,
        totalOutCameras: d.totalOutCameras || 0,
        installedOutCameras: d.installedOutCameras || 0,
      });
    } catch (err: any) {
      console.error("Error loading dashboard:", err);
      toast({
        variant: "destructive",
        title: "Error",
        description: err.message || "Failed to load dashboard data.",
      });
    } finally {
      setLoading(false);
    }
  };

  // 🧩 3. Initialize
  useEffect(() => {
    (async () => {
      setLoadingInitial(true);
      const u = await getUser();
      if (u?.districts?.length) {
        const districtId = u.districts[0].documentId;
        await fetchDashboardData(districtId);
      } else {
        setLoading(false);
        toast({
          variant: "destructive",
          title: "No District Assigned",
          description: "This coordinator is not linked to any district.",
        });
      }
      setLoadingInitial(false);
    })();
  }, []);

  // 🧩 4. Loader
  if (loadingInitial)
    return (
      <div className="min-h-screen bg-gray-50 py-10 px-6">
        <div className="max-w-7xl mx-auto">
          <Skeleton active paragraph={{ rows: 1 }} className="mb-6" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mb-10">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} active paragraph={{ rows: 2 }} />
            ))}
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <Skeleton active paragraph={{ rows: 8 }} />
          </div>
        </div>
      </div>
    );

  // 🧩 5. UI
  return (
    <div className="min-h-screen bg-gray-50 py-10 px-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-semibold text-gray-800 mb-6">
          District Dashboard — {district?.district_name}
        </h1>

        {/* Overview Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mb-10">
          <DashboardCard
            icon={<MapPin className="text-indigo-500" />}
            label="Total Assemblies"
            value={summary.totalAssemblies}
          />
          <DashboardCard
            icon={<FileSpreadsheet className="text-amber-500" />}
            label="Total Polling Stations"
            value={summary.totalLocations}
          />
          <DashboardCard
            icon={<ClipboardList className="text-green-500" />}
            label="Surveys (Raised / Total)"
            value={`${summary.raisedSurveys} / ${summary.totalSurveys}`}
          />
          {/* <DashboardCard
            icon={<BarChart3 className="text-blue-500" />}
            label="BOQs (Raised / Total)"
            value={`${summary.raisedBoqs} / ${summary.totalBoqs}`}
          /> */}
          <DashboardCard
            icon={<ClipboardList className="text-indigo-500" />}
            label="IN Cameras (Installed / Total)"
            value={`${summary.installedInCameras} / ${summary.totalInCameras}`}
          />
          <DashboardCard
            icon={<ClipboardList className="text-orange-500" />}
            label="OUT Cameras (Installed / Total)"
            value={`${summary.installedOutCameras} / ${summary.totalOutCameras}`}
          />
        </div>

        {/* Assemblies Table */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4 text-gray-700">
            Assemblies Summary
          </h2>
          <div className="w-full overflow-x-auto">
            <Table
              dataSource={assemblies}
              pagination={false}
              rowKey="id"
              columns={[
                { title: "Assembly Name", dataIndex: "assemblyName" },
                { title: "Assembly No", dataIndex: "assemblyNo" },
                {
                  title: "Total Polling Stations",
                  dataIndex: "totalLocations",
                },
                { title: "Raised Surveys", dataIndex: "raisedSurveys" },
                { title: "Raised BOQs", dataIndex: "raisedBoqs" },
                {
                  title: "IN Cameras (Installed / Total)",
                  render: (r) =>
                    `${r.installedInCameras} / ${r.totalInCameras}`,
                },
                {
                  title: "OUT Cameras (Installed / Total)",
                  render: (r) =>
                    `${r.installedOutCameras} / ${r.totalOutCameras}`,
                },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// 🧩 Reusable Dashboard Card Component
const DashboardCard = ({ icon, label, value }: any) => (
  <Card className="shadow-md border-indigo-100">
    <CardContent className="p-5 flex items-center gap-3">
      {icon}
      <div>
        <h3 className="text-gray-600 text-sm">{label}</h3>
        <p className="text-lg font-semibold text-gray-900">{value}</p>
      </div>
    </CardContent>
  </Card>
);
