"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { message, Spin, Table, Input, Select, Tag, Button, Space } from "antd";
import { PageLayout } from "@/components/layout/page-layout";
import { ModernCard } from "@/components/ui/modern-card";
import { SearchOutlined, FilterOutlined, EyeOutlined } from "@ant-design/icons";
import { MapPin, Building, FileText, Camera } from "lucide-react";
import bpi from "@/lib/api";

const { Option } = Select;

export default function AssembliesPage() {
  const [assemblies, setAssemblies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("all");
  const [districts, setDistricts] = useState<string[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
  const [total, setTotal] = useState(0);
  const [summaryData, setSummaryData] = useState<{
    totalLocations: number;
    totalSurveys: number;
    totalBoqs: number;
  }>({ totalLocations: 0, totalSurveys: 0, totalBoqs: 0 });

  const router = useRouter();

  // Fetch assemblies with filters
  // Accept explicit search and district parameters to avoid stale state issues
  const fetchAssemblies = async (
    page = 1,
    pageSize = 10,
    search: string | undefined = searchTerm,
    district: string | undefined = selectedDistrict,
  ) => {
    try {
      setLoading(true);

      // Use Strapi public API endpoint and include relations
      // bpi.baseURL already includes /api, so request path should NOT include /api again
      let url = `/assemblies?
populate[district][fields][0]=district_name&
populate[locations][fields][0]=id&
pagination[page]=${page}&pagination[pageSize]=${pageSize}
`;

      // Apply search filter (use passed value if provided)
      if (search && search.toString().trim()) {
        // Strapi field is Assembly_Name - use case-insensitive contains
        url += `&filters[Assembly_Name][$containsi]=${encodeURIComponent(
          search.toString().trim(),
        )}`;
      }

      // Apply district filter (use passed value if provided)
      if (district && district !== "all") {
        // district is a relation; filter by district_name
        url += `&filters[district][district_name][$eq]=${encodeURIComponent(district)}`;
      }

      const response = await bpi.get(url);
      const rawData = response.data?.data || [];

      // Normalize raw items into the shape used by this table
      const data = await Promise.all(
        rawData.map(async (item: any) => {
          const assemblyName =
            item?.Assembly_Name ?? item?.attributes?.Assembly_Name ?? "";

          const assemblyNo =
            item?.Assembly_No ?? item?.attributes?.Assembly_No ?? "";

          const district =
            item?.district?.district_name ??
            item?.attributes?.district?.district_name ??
            "";

          const locations = item?.locations ?? [];
          const totalLocations = Array.isArray(locations)
            ? locations.length
            : 0;

          // ✅ REAL survey count
          const surveyRes = await bpi.get("/locations", {
            params: {
              "filters[assembly][documentId][$eq]": item.documentId,
              "filters[survey][state][$in]": ["Raised", "Completed"],
              "pagination[pageSize]": 1,
            },
          });

          const raisedSurveys = surveyRes.data?.meta?.pagination?.total || 0;

          return {
            id: item.id,
            documentId: item.documentId,
            assemblyName,
            assemblyNo,
            district,
            totalLocations,
            raisedSurveys, // ✅ correct now
          };
        }),
      );

      setAssemblies(data);
      setTotal(response.data?.meta?.pagination?.total || data.length);
      setPagination({ current: page, pageSize });

      if (district === "all") {
        loadSummary("all");
      } else {
        loadSummary(district, data);
      }

      // districts are fetched separately via the /districts endpoint
      // (keeps the filter list canonical and decoupled from paginated results)
    } catch (error) {
      console.error("Error fetching assemblies:", error);
      message.error("Failed to load assemblies data");
      setAssemblies([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  const loadSummary = async (district: string, assembliesData?: any[]) => {
    try {
      // ✅ ONLY use API when ALL
      if (district === "all") {
        const res = await bpi.get("/dashboard/superadmin");
        const d = res.data?.data;

        setSummaryData({
          totalLocations: d.totalLocations,
          totalSurveys: d.totalSurveys,
          totalBoqs: d.totalBoqs,
        });
        return;
      }

      // ✅ For district → calculate like before
      let totalLocations = 0;
      let totalSurveys = 0;
      let totalBoqs = 0;

      (assembliesData || []).forEach((item: any) => {
        totalLocations += item.totalLocations ?? 0;
        totalSurveys += item.raisedSurveys ?? 0;
        totalBoqs += item.raisedBoqs ?? 0;
      });

      setSummaryData({ totalLocations, totalSurveys, totalBoqs });
    } catch (err) {
      console.error("Summary load failed", err);
    }
  };

  // Fetch districts for filter dropdown (canonical list)
  const fetchDistricts = async () => {
    try {
      // bpi.baseURL already contains /api
      const res = await bpi.get(
        "/districts?fields[0]=district_name&pagination[pageSize]=1000",
      );
      const raw = res.data?.data || [];
      const names = raw
        .map((d: any) => d?.district_name ?? d?.attributes?.district_name ?? "")
        .filter(Boolean);
      setDistricts(names as string[]);
    } catch (err) {
      console.error("Error fetching districts:", err);
    }
  };

  // Handle search
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setPagination({ ...pagination, current: 1 });
    // pass both search and current district filter
    fetchAssemblies(1, pagination.pageSize, value, selectedDistrict);
    // fetchSummaryData(value, selectedDistrict);
  };

  // Handle district filter
  const handleDistrictFilter = (value?: string) => {
    const districtValue = value ?? "all";
    setSelectedDistrict(districtValue);
    setPagination({ ...pagination, current: 1 });

    fetchAssemblies(1, pagination.pageSize, searchTerm, districtValue);
    loadSummary(districtValue);
  };

  // Handle table pagination
  const handleTableChange = (newPagination: any) => {
    // pass current filters when changing pagination
    fetchAssemblies(
      newPagination.current,
      newPagination.pageSize,
      searchTerm,
      selectedDistrict,
    );
  };

  // View assembly details
  const handleViewAssembly = (record: any) => {
    router.push(`/assemblies/${record.documentId}`);
  };

  // View blocks under assembly (use documentId if available)
  const handleViewBlocks = (record: any) => {
    const docId = record.documentId ?? record.id;
    router.push(`/assemblies/${docId}/blocks`);
  };

  // useEffect(() => {
  //   fetchAssemblies();
  //   fetchSummaryData();
  //   fetchDistricts();
  // }, []);

  useEffect(() => {
    const district = "all";

    setSelectedDistrict(district);
    fetchAssemblies(1, pagination.pageSize, searchTerm, district);
    loadSummary(district); // ✅ ADD THIS

    fetchDistricts();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchAssemblies(1, pagination.pageSize, searchTerm, selectedDistrict);
      loadSummary(selectedDistrict); // ✅ ADD THIS
    }, 400);

    return () => clearTimeout(t);
  }, [searchTerm]);

  // Table columns
  const columns = [
    {
      title: "Assembly Name",
      dataIndex: "assemblyName",
      width: 100,
      key: "assemblyName",
      render: (text: string) => (
        <span className="font-medium text-blue-600 break-words">{text}</span>
      ),
    },
    {
      title: "Assembly No",
      dataIndex: "assemblyNo",
      key: "assemblyNo",
      width: 120,
    },
    {
      title: "District",
      dataIndex: "district",
      key: "district",
      width: 150,
      render: (district: string) => (
        <Tag color="blue" className="px-3 py-1">
          {district}
        </Tag>
      ),
    },
    // {
    //   title: "Total Locations",
    //   dataIndex: "totalLocations",
    //   key: "totalLocations",
    //   width: 120,
    //   render: (value: number) => (
    //     <div className="flex items-center gap-2">
    //       <MapPin className="w-4 h-4 text-gray-600" />
    //       <span className="font-semibold">{value}</span>
    //     </div>
    //   ),
    // },
    {
      title: "Surveys",
      key: "surveys",
      width: 120,
      render: (_: any, record: any) => (
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-purple-600" />
          <span>
            {record.raisedSurveys} / {record.totalLocations}
          </span>
        </div>
      ),
    },
    // {
    //   title: "BOQs",
    //   key: "boqs",
    //   width: 120,
    //   render: (_: any, record: any) => (
    //     <div className="flex items-center gap-2">
    //       <Building className="w-4 h-4 text-amber-600" />
    //       <span>
    //         {record.raisedBoqs} / {record.totalLocations}
    //       </span>
    //     </div>
    //   ),
    // },
    // {
    //   title: "IN Cameras",
    //   key: "inCameras",
    //   width: 120,
    //   render: (_: any, record: any) => (
    //     <div className="flex items-center gap-2">
    //       <Camera className="w-4 h-4 text-green-600" />
    //       <span>
    //         {record.installedInCameras} / {record.totalInCameras}
    //       </span>
    //     </div>
    //   ),
    // },
    // {
    //   title: "OUT Cameras",
    //   key: "outCameras",
    //   width: 120,
    //   render: (_: any, record: any) => (
    //     <div className="flex items-center gap-2">
    //       <Camera className="w-4 h-4 text-orange-600" />
    //       <span>
    //         {record.installedOutCameras} / {record.totalOutCameras}
    //       </span>
    //     </div>
    //   ),
    // },
    {
      title: "Actions",
      key: "actions",
      width: 60,
      fixed: "right" as const,
      render: (_: any, record: any) => (
        <Space size="middle">
          <Button
            type="primary"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewAssembly(record)}
          >
            View
          </Button>
          {/* <Button
            size="small"
            onClick={() => handleViewBlocks(record)}
            className="bg-blue-100 text-blue-700 hover:bg-blue-200"
          >
            Blocks
          </Button> */}
        </Space>
      ),
    },
  ];

  return (
    <PageLayout>
      <main className="sm:p-8 bg-gray-50 min-h-screen">
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Assemblies</h1>
              <p className="text-gray-600 mt-2 text-sm">
                Manage and monitor all assembly constituencies in Bihar
              </p>
            </div>
            {/* <Button
              type="primary"
              size="large"
              onClick={() => router.push("/assemblies/add")}
              className="bg-blue-500 hover:bg-blue-600"
            >
              + Add New Assembly
            </Button> */}
          </div>
        </div>

        {/* Filters Section */}
        <ModernCard className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Search Input */}
            <Input
              placeholder="Search by assembly name..."
              prefix={<SearchOutlined />}
              size="large"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              allowClear
            />

            {/* District Filter */}
            <Select
              placeholder="Filter by District"
              size="large"
              value={selectedDistrict}
              onChange={handleDistrictFilter}
              allowClear
            >
              <Option value="all">All Districts</Option>
              {districts.map((district) => (
                <Option key={district} value={district}>
                  {district}
                </Option>
              ))}
            </Select>

            {/* Clear Filters Button */}
            {(searchTerm || selectedDistrict !== "all") && (
              <Button
                type="default"
                size="large"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedDistrict("all");
                  fetchAssemblies(1, pagination.pageSize, "", "all");
                  loadSummary("all"); // ✅ ADD THIS
                }}
                className="flex items-center gap-2"
              >
                <FilterOutlined />
                Clear Filters
              </Button>
            )}
          </div>
        </ModernCard>

        {/* Summary Cards */}
        {!loading && assemblies.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <ModernCard className="text-center p-4">
              <div className="text-2xl font-bold text-blue-600">{total}</div>
              <div className="text-gray-600">Total Assemblies</div>
            </ModernCard>

            <ModernCard className="text-center p-4">
              <div className="text-2xl font-bold text-green-600">
                {summaryData.totalLocations}
              </div>
              <div className="text-gray-600">Total Polling Stations</div>
            </ModernCard>

            <ModernCard className="text-center p-4">
              <div className="text-2xl font-bold text-purple-600">
                {summaryData.totalSurveys}
              </div>
              <div className="text-gray-600">Raised Surveys</div>
            </ModernCard>

            {/* <ModernCard className="text-center p-4">
              <div className="text-2xl font-bold text-amber-600">
                {summaryData.totalBoqs}
              </div>
              <div className="text-gray-600">Raised BOQs</div>
            </ModernCard> */}
          </div>
        )}

        {/* Assemblies Table */}
        <ModernCard>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-700">
              Assembly Constituencies
            </h2>
            <span className="text-sm text-gray-500">
              Showing {assemblies.length} of {total} assemblies
            </span>
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-64">
              <Spin size="large" />
            </div>
          ) : assemblies.length === 0 ? (
            <div className="text-center py-12">
              <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 font-medium">No assemblies found</p>
              <p className="text-gray-400 text-sm mt-1">
                Try adjusting your search or filter criteria
              </p>
            </div>
          ) : (
            <Table
              dataSource={assemblies}
              columns={columns}
              rowKey={(r) => r.documentId ?? r.id}
              pagination={{
                current: pagination.current,
                pageSize: pagination.pageSize,
                total: total,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `Total ${total} assemblies`,
              }}
              onChange={handleTableChange}
              scroll={{ x: 1200 }}
              className="shadow-sm rounded"
            />
          )}
        </ModernCard>
      </main>
    </PageLayout>
  );
}
