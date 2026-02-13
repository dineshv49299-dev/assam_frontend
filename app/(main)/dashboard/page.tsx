"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { message, Spin, Table, Skeleton } from "antd";
import { PageLayout } from "@/components/layout/page-layout";
import { ModernCard } from "@/components/ui/modern-card";
import { StatCard } from "@/components/ui/stat-card";
import {
  MapPin,
  Box,
  FileText,
  ClipboardList,
  CheckCircle,
} from "lucide-react";
import bpi from "@/lib/api";
import UploadLocations from "@/components/locations/UploadLocations";
// import bpi from "@/lib/bpi";

export default function BiharElectionDashboard() {
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingDistrict, setLoadingDistrict] = useState(true);
  const [loadingAssembly, setLoadingAssembly] = useState(true);
  const [stats, setStats] = useState({
    totalDistricts: 0,
    totalAssemblies: 0,
    totalLocations: 0,
    totalSurveys: 0,
    totalBoqs: 0,
    totalInCameras: 0,
    installedInCameras: 0,
    totalOutCameras: 0,
    installedOutCameras: 0,
  });
  const [districtSummary, setDistrictSummary] = useState<any[]>([]);
  const [assemblySummary, setAssemblySummary] = useState<any[]>([]);
  const router = useRouter();

  useEffect(() => {
    const fetchAll = async () => {
      try {
        // ✅ 1️⃣ Fetch overall superadmin summary (fast cached)
        setLoadingStats(true);
        const superRes = await bpi.get("/dashboard/superadmin");
        setStats(superRes.data?.data || {});
        setLoadingStats(false);

        // ✅ 2️⃣ Fetch district-level summaries (from new batch endpoint)
        setLoadingDistrict(true);
        const distRes = await bpi.get("/dashboard/districts");
        setDistrictSummary(distRes.data?.data || []);
        setLoadingDistrict(false);

        // ✅ 3️⃣ Fetch assembly-level summaries (from new batch endpoint)
        setLoadingAssembly(true);
        const asmRes = await bpi.get("/dashboard/assemblies");
        setAssemblySummary(asmRes.data?.data || []);
        setLoadingAssembly(false);
      } catch (err) {
        console.error("❌ Error loading dashboard:", err);
        message.error("Failed to load dashboard data");
        setLoadingStats(false);
        setLoadingDistrict(false);
        setLoadingAssembly(false);
      }
    };

    fetchAll();
  }, []);

  return (
    <PageLayout>
      <main className="sm:p-8 bg-gray-50 min-h-screen">
        {/* Header Section */}
        <div className="mb-8 text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-3xl font-bold text-gray-900"
          >
            Assam Election Monitoring Dashboard
          </motion.h1>
          <p className="text-gray-600 mt-2 text-sm">
            Real-time project summary and operational overview
          </p>
        </div>

        {/* Project Info */}
        <ModernCard className="mb-6">
          <h3 className="text-lg font-semibold mb-2 text-gray-800">
            Project Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm text-gray-700">
            <div>
              <span className="font-medium">Project Name:</span> Assam Election
              Monitoring
            </div>
            <div>
              <span className="font-medium">Project Code:</span> AEM-2026
            </div>
            <div>
              <span className="font-medium">State:</span> Bihar
            </div>
            <div>
              <span className="font-medium">Managed By:</span> Brihaspathi
              Technologies Pvt. Ltd.
            </div>
            <div>
              <span className="font-medium">Phase:</span> Phase I – Setup &
              Monitoring
            </div>
            <div>
              <span className="font-medium">Description:</span> Election data
              management, coordination, and live booth monitoring system.
            </div>
          </div>
        </ModernCard>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
          {loadingStats ? (
            <>
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-lg p-6 shadow-sm">
                  <Skeleton active paragraph={{ rows: 2 }} />
                </div>
              ))}
            </>
          ) : (
            <>
              <StatCard
                title="Districts"
                value={stats.totalDistricts}
                subtitle="Included in this project"
                icon={<MapPin className="w-6 h-6" />}
                color="blue"
                onClick={() => router.push("/districts")}
              />
              <StatCard
                title="Assemblies"
                value={stats.totalAssemblies}
                subtitle="Total covered assemblies"
                icon={<Box className="w-6 h-6" />}
                color="orange"
                onClick={() => router.push("/assemblies")}
              />
              <StatCard
                title="Polling Stations"
                value={stats.totalLocations}
                subtitle="Polling/Booth locations"
                icon={<MapPin className="w-6 h-6" />}
                color="green"
              />
              <StatCard
                title="Raised Surveys"
                value={stats.totalSurveys}
                subtitle="Submitted field surveys"
                icon={<FileText className="w-6 h-6" />}
                color="purple"
              />
              {/* <StatCard
                title="Raised BOQs"
                value={stats.totalBoqs}
                subtitle="Total generated BOQs"
                icon={<ClipboardList className="w-6 h-6" />}
                color="amber"
              /> */}
              <StatCard
                title="Status"
                value="Active"
                subtitle="Currently operational"
                icon={<CheckCircle className="w-6 h-6" />}
                color="green"
              />
            </>
          )}
        </div>

        {/* 📍 District Summary Table */}
        <ModernCard className="mb-8">
          <h2 className="text-lg font-semibold mb-4 text-gray-700">
            District Summary
          </h2>
          {loadingDistrict ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} active paragraph={{ rows: 1 }} />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table
                dataSource={districtSummary}
                pagination={false}
                rowKey="id"
                columns={[
                  { title: "District", dataIndex: "name" },
                  { title: "Assemblies", dataIndex: "assemblies" },
                  { title: "Total Locations", dataIndex: "totalLocations" },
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
          )}
        </ModernCard>

        {/* 🏛 Assembly Summary Table */}
        <ModernCard>
          <h2 className="text-lg font-semibold mb-4 text-gray-700">
            Assembly Summary
          </h2>
          {loadingAssembly ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} active paragraph={{ rows: 1 }} />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table
                dataSource={assemblySummary}
                pagination={false}
                rowKey="id"
                columns={[
                  { title: "Assembly Name", dataIndex: "assemblyName" },
                  { title: "Assembly No", dataIndex: "assemblyNo" },
                  { title: "District", dataIndex: "district" },
                  { title: "Total Locations", dataIndex: "totalLocations" },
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
          )}
        </ModernCard>
      </main>
    </PageLayout>
  );
}
