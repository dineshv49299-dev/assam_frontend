"use client";

import React, { useEffect, useState } from "react";
import {
  Input,
  Select,
  Spin,
  Table,
  Tag,
  Button,
  Modal,
  Space,
  Skeleton,
  Card,
} from "antd";
import {
  EyeOutlined,
  DeleteOutlined,
  EditOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import api from "@/lib/api";
import { useRouter } from "next/navigation";
import CreateCoordinatorModal from "@/components/coordinator/Createcoordinator";
import { Edit3 } from "lucide-react";
import EditUserModal from "@/components/users/Editusermodal";
import ViewUserModal from "@/components/users/ViewUserModal";

const { Option } = Select;

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [loadingTable, setLoadingTable] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRole, setSelectedRole] = useState("all");
  const [roles, setRoles] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
  const [total, setTotal] = useState(0);
  const [loggedInUserId, setLoggedInUserId] = useState<number | null>(null);

  // KPI state for coordinator counts
  const [districtCoordinators, setDistrictCoordinators] = useState(0);
  const [assemblyCoordinators, setAssemblyCoordinators] = useState(0);
  const [blockCoordinators, setBlockCoordinators] = useState(0);
  const [boothCoordinators, setBoothCoordinators] = useState(0);
  const [kpiLoading, setKpiLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const [viewOpen, setViewOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const router = useRouter();

  useEffect(() => {
    const initializeData = async () => {
      try {
        // Get logged-in user ID from localStorage
        const userData = localStorage.getItem("userData");
        if (userData) {
          const user = JSON.parse(userData);
          setLoggedInUserId(user.id);
        }

        // Fetch users on initial load
        setLoadingInitial(true);
        await fetchUsersWithFilters("", "all", 1, 10, null);
        setLoadingInitial(false);
      } catch (err) {
        console.error("Error initializing data:", err);
        setLoadingInitial(false);
      }
    };

    initializeData();
    fetchRoles();
    fetchCoordinatorCounts();
  }, []);

  // Fetch roles
  const fetchRoles = async () => {
    try {
      const res = await api.get("/users-permissions/roles");
      setRoles(res.data.roles || []);
    } catch (err) {
      console.error("Error fetching roles:", err);
    }
  };

  // Fetch coordinator counts for KPI cards
  const fetchCoordinatorCounts = async () => {
    setKpiLoading(true);
    try {
      // Fetch all users without pagination to get complete counts
      const res = await api.get(
        "/users?populate[role]=true&populate[districts]=true&pagination[pageSize]=1000",
      );

      let usersData: any[] = [];
      if (Array.isArray(res.data)) {
        usersData = res.data;
      } else if (res.data.data && Array.isArray(res.data.data)) {
        usersData = res.data.data;
      }

      // Count users by role
      const district = usersData.filter(
        (u: any) => u.role?.name?.toLowerCase() === "district coordinator",
      ).length;
      const assembly = usersData.filter(
        (u: any) => u.role?.name?.toLowerCase() === "assembly coordinator",
      ).length;
      const block = usersData.filter(
        (u: any) => u.role?.name?.toLowerCase() === "block coordinator",
      ).length;
      const booth = usersData.filter(
        (u: any) => u.role?.name?.toLowerCase() === "booth coordinator",
      ).length;

      setDistrictCoordinators(district);
      setAssemblyCoordinators(assembly);
      setBlockCoordinators(block);
      setBoothCoordinators(booth);
    } catch (err) {
      console.error("Error fetching coordinator counts:", err);
    } finally {
      setKpiLoading(false);
    }
  };

  // Handle search
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setPagination({ ...pagination, current: 1 });
    // Pass the search value directly instead of relying on state
    fetchUsersWithFilters(
      value,
      selectedRole,
      1,
      pagination.pageSize,
      loggedInUserId,
    );
  };

  // Handle role filter
  const handleRoleFilter = (value: string) => {
    setSelectedRole(value);
    setPagination({ ...pagination, current: 1 });
    // Pass the role value directly instead of relying on state
    fetchUsersWithFilters(
      searchTerm,
      value,
      1,
      pagination.pageSize,
      loggedInUserId,
    );
  };

  // Add this inside your component (or outside if preferred)
  const getRoleIdByName = (roleName: string): string | null => {
    const role = roles.find(
      (r) => r.name?.toLowerCase() === roleName.toLowerCase(),
    );
    return role ? role.id.toString() : null;
  };

  const getAssignedArea = (record: any) => {
    const role = record.role?.name?.toLowerCase();

    // DISTRICT COORDINATOR
    if (role === "district coordinator") {
      if (!record.districts?.length) return "—";
      return record.districts.map((d: any) => d.district_name).join(", ");
    }

    // ASSEMBLY COORDINATOR
    if (role === "assembly coordinator") {
      if (!record.assemblies?.length) return "—";
      return record.assemblies
        .map((a: any) => a.Assembly_Name || a.name)
        .join(", ");
    }

    // BLOCK COORDINATOR
    if (role === "block coordinator") {
      if (!record.blocks?.length) return "—";
      return record.blocks.map((b: any) => b.Block_Name || b.name).join(", ");
    }

    // BOOTH COORDINATOR
    if (role === "booth coordinator") {
      if (!record.locations?.length) return "—";
      return record.locations.map((l: any) => l.PS_Name || l.name).join(", ");
    }

    return "—";
  };

  // Fetch users with explicit filter parameters
  const fetchUsersWithFilters = async (
    search: string,
    role: string,
    page = 1,
    pageSize = 10,
    userId: number | null = null,
  ): Promise<void> => {
    setLoadingTable(true);
    try {
      // Nested populate to get profile with createdby user details
      // let url = `/users?populate[role]=*&populate[profile][populate][createdby]=*&populate[districts]=*&populate[assemblies][populate][district]=*&populate[blocks][populate][assembly][populate][district]=*&populate[locations][populate][assembly][populate][district]=*&pagination[page]=${page}&pagination[pageSize]=${pageSize}`;

      // let url = `/users?populate=*&pagination[page]=${page}&pagination[pageSize]=${pageSize}`;

      let url =
        `/users?` +
        `populate[role]=*&` +
        `populate[profile][populate][createdby]=*&` +
        `populate[districts]=*&` +
        `populate[assemblies][populate][district]=*&` +
        `populate[blocks]=*&` +
        `populate[locations][populate][assembly][populate][district]=*&` +
        `pagination[page]=${page}&pagination[pageSize]=${pageSize}`;

      if (search && search.trim()) {
        url += `&filters[email][$contains]=${encodeURIComponent(search.trim())}`;
      }

      if (role !== "all") {
        url += `&filters[role][id][$eq]=${Number(role)}`;
      }

      console.log("Fetching users with URL:", url);
      const res = await api.get(url);
      console.log("Raw API response:", res.data);

      // Handle different response structures
      let usersData: any[] = [];
      let totalCount = 0;

      if (Array.isArray(res.data)) {
        // Response is direct array
        usersData = res.data;
        totalCount = res.data.length;
      } else if (res.data.data && Array.isArray(res.data.data)) {
        // Response has data property
        usersData = res.data.data;
        totalCount = res.data.meta?.pagination?.total || res.data.data.length;
      }

      console.log("Processed users data:", usersData, "Total:", totalCount);

      setUsers(usersData);

      console.log("Setting total count to:", usersData);
      setTotal(totalCount);
      setPagination({ current: page, pageSize });
    } catch (err) {
      console.error("Error fetching users:", err);
      setUsers([]);
      setTotal(0);
    } finally {
      setLoadingTable(false);
    }
  };

  // Get role name by ID
  const getRoleName = (roleId: number) => {
    const role = roles.find((r) => r.id === roleId);
    return role?.name || "N/A";
  };

  // Get role color
  const getRoleColor = (roleName: string) => {
    const colorMap: any = {
      superadmin: "red",
      "district coordinator": "orange",
      "assembly coordinator": "blue",
      "block coordinator": "green",
      "booth coordinator": "cyan",
      authenticated: "default",
    };
    return colorMap[roleName?.toLowerCase()] || "default";
  };

  // Handle pagination change
  const handleTableChange = (newPagination: any) => {
    fetchUsersWithFilters(
      searchTerm,
      selectedRole,
      newPagination.current,
      newPagination.pageSize,
      loggedInUserId,
    );
  };

  // Table columns
  const columns = [
    {
      title: "Username",
      dataIndex: "username",
      key: "username",
      width: 150,
      render: (text: string) => <span className="font-medium">{text}</span>,
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      width: 200,
    },
    {
      title: "Full Name",
      key: "fullName",
      width: 150,
      render: (_: any, record: any) => record.profile?.Full_Name || "—",
    },
    {
      title: "Phone",
      key: "phone",
      width: 120,
      render: (_: any, record: any) => record.profile?.Phone_Number || "—",
    },
    // {
    //   title: "District",
    //   key: "district",
    //   width: 150,
    //   render: (_: any, record: any) => record.profile?.District || "—",
    // },
    // {
    //   title: "Assembly",
    //   key: "assembly",
    //   width: 150,
    //   render: (_: any, record: any) => record.profile?.Assembly || "—",
    // },
    {
      title: "Role",
      key: "role",
      width: 150,
      render: (_: any, record: any) => {
        const roleName = record.role?.name || "N/A";
        return (
          <Tag color={getRoleColor(roleName)} className="px-3 py-1">
            {roleName}
          </Tag>
        );
      },
    },
    {
      title: "Created By",
      key: "createdBy",
      width: 150,
      render: (_: any, record: any) => (
        <span>{record.profile?.createdby?.username || "—"}</span>
      ),
    },
    {
      title: "Status",
      key: "confirmed",
      width: 100,
      render: (_: any, record: any) => (
        <Tag color={record.confirmed ? "green" : "orange"}>
          {record.confirmed ? "Confirmed" : "Pending"}
        </Tag>
      ),
    },

    // {
    //   title: "Assigned Area",
    //   key: "assignedArea",
    //   width: 250,
    //   render: (_: any, record: any) => {
    //     const role = record.role?.name?.toLowerCase();

    //     // DISTRICT COORDINATOR
    //     if (role === "district coordinator") {
    //       if (!record.districts?.length) return "—";
    //       return record.districts.map((d: any) => d.district_name).join(", ");
    //     }

    //     // ASSEMBLY COORDINATOR
    //     if (role === "assembly coordinator") {
    //       if (!record.assemblies?.length) return "—";
    //       return record.assemblies
    //         .map(
    //           (a: any) =>
    //             `${a.district?.district_name || ""} - ${a.Assembly_Name}`,
    //         )
    //         .join(", ");
    //     }

    //     // BOOTH COORDINATOR
    //     if (role === "booth coordinator") {
    //       if (!record.locations?.length) return "—";
    //       return record.locations
    //         .map(
    //           (l: any) =>
    //             `${l.assembly?.district?.district_name || ""} - ${l.assembly?.Assembly_Name || ""} - ${l.PS_Name}`,
    //         )
    //         .join(", ");
    //     }

    //     return "—";
    //   },
    // },

    {
      title: "Actions",
      key: "actions",
      width: 150,
      fixed: "right" as const,
      render: (_: any, record: any) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => {
              setSelectedUser(record);
              setViewOpen(true);
            }}
          >
            View
          </Button>
          <Button
            type="primary"
            size="small"
            icon={<Edit3 className="w-4 h-4" />}
            onClick={() => {
              setEditUserId(record.documentId);
              setIsEditOpen(true);
            }}
          >
            Edit
          </Button>
        </Space>
      ),
    },
  ];

  // View user details
  const handleViewUser = (record: any) => {
    Modal.info({
      title: "User Details",
      width: 700,
      content: (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-gray-600 text-sm">Username</p>
              <p className="font-semibold">{record.username}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Email</p>
              <p className="font-semibold">{record.email}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Full Name</p>
              <p className="font-semibold">
                {record.profile?.Full_Name || "—"}
              </p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Phone</p>
              <p className="font-semibold">
                {record.profile?.Phone_Number || "—"}
              </p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Aadhar</p>
              <p className="font-semibold">{record.profile?.Aadhar || "—"}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">State</p>
              <p className="font-semibold">{record.profile?.State || "—"}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">District</p>
              <p className="font-semibold">{record.profile?.District || "—"}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Assembly</p>
              <p className="font-semibold">{record.profile?.Assembly || "—"}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Village</p>
              <p className="font-semibold">{record.profile?.Village || "—"}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Pincode</p>
              <p className="font-semibold">{record.profile?.Pincode || "—"}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Role</p>
              <Tag color={getRoleColor(record.role?.name)}>
                {record.role?.name || "N/A"}
              </Tag>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Status</p>
              <Tag color={record.confirmed ? "green" : "orange"}>
                {record.confirmed ? "Confirmed" : "Pending"}
              </Tag>
            </div>
            <div className="col-span-2">
              <p className="text-gray-600 text-sm mb-2">Assigned Areas</p>

              {record.role?.name?.toLowerCase() === "district coordinator" &&
                (record.districts?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {record.districts.map((d: any) => (
                      <Tag key={d.id} color="orange">
                        {d.district_name}
                      </Tag>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400">No districts assigned</p>
                ))}

              {record.role?.name?.toLowerCase() === "assembly coordinator" &&
                (record.assemblies?.length ? (
                  <div className="space-y-2">
                    {record.assemblies.map((a: any) => (
                      <div key={a.id} className="border rounded p-2 bg-gray-50">
                        <div className="font-medium text-blue-600">
                          {a.Assembly_Name}
                        </div>
                        <div className="text-xs text-gray-500">
                          District: {a.district?.district_name || "—"}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400">No assemblies assigned</p>
                ))}

              {record.role?.name?.toLowerCase() === "block coordinator" &&
                (record.blocks?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {record.blocks.map((b: any) => (
                      <Tag key={b.id} color="green">
                        {b.Block_Name || b.name}
                      </Tag>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400">No blocks assigned</p>
                ))}

              {record.role?.name?.toLowerCase() === "booth coordinator" &&
                (record.locations?.length ? (
                  <div className="space-y-2">
                    {record.locations.map((l: any) => (
                      <div key={l.id} className="border rounded p-2 bg-gray-50">
                        <div className="font-medium text-cyan-600">
                          {l.PS_Name}
                        </div>
                        <div className="text-xs text-gray-500">
                          Assembly: {l.assembly?.Assembly_Name || "—"}
                        </div>
                        <div className="text-xs text-gray-500">
                          District: {l.assembly?.district?.district_name || "—"}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400">No booths assigned</p>
                ))}
            </div>

            <div>
              <p className="text-gray-600 text-sm">Created By</p>
              <p className="font-semibold">
                {record.profile?.createdby?.username || "—"}
              </p>
            </div>
          </div>
        </div>
      ),
      okText: "Close",
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 sm:px-6 lg:px-8 py-6">
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
          <h1 className="text-3xl font-bold text-gray-800">Users Management</h1>
          <Button
            type="primary"
            size="large"
            onClick={() => setCreateOpen(true)}
            className="bg-blue-500 hover:bg-blue-600"
          >
            + Add New User
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <Card
            loading={kpiLoading}
            className="text-center hover:shadow-md cursor-pointer transition-shadow"
            hoverable
            onClick={() => {
              const roleId = getRoleIdByName("District Coordinator");
              if (roleId) handleRoleFilter(roleId);
            }}
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <TeamOutlined className="text-2xl text-orange-500" />
            </div>
            <div className="text-3xl font-bold text-orange-600">
              {districtCoordinators}
            </div>
            <div className="text-gray-600 text-sm font-medium mt-1">
              District Coordinators
            </div>
          </Card>

          <Card
            loading={kpiLoading}
            className="text-center hover:shadow-md cursor-pointer transition-shadow"
            hoverable
            onClick={() => {
              const roleId = getRoleIdByName("Assembly Coordinator");
              if (roleId) handleRoleFilter(roleId);
            }}
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <TeamOutlined className="text-2xl text-blue-500" />
            </div>
            <div className="text-3xl font-bold text-blue-600">
              {assemblyCoordinators}
            </div>
            <div className="text-gray-600 text-sm font-medium mt-1">
              Assembly Coordinators
            </div>
          </Card>

          {/* Booth Coordinators Card */}
          <Card
            loading={kpiLoading}
            className="text-center hover:shadow-md cursor-pointer transition-shadow"
            hoverable
            onClick={() => {
              const roleId = getRoleIdByName("Booth Coordinator");
              if (roleId) handleRoleFilter(roleId);
            }}
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <TeamOutlined className="text-2xl text-cyan-500" />
            </div>
            <div className="text-3xl font-bold text-cyan-600">
              {boothCoordinators}
            </div>
            <div className="text-gray-600 text-sm font-medium mt-1">
              Booth Coordinators
            </div>
          </Card>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <Input
            placeholder="Search by email or username..."
            size="large"
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
            allowClear
          />
          <Select
            placeholder="Filter by Role"
            size="large"
            value={selectedRole}
            onChange={handleRoleFilter}
          >
            <Option value="all">All Roles</Option>
            {roles
              .filter(
                (role: any) =>
                  ![
                    "authenticated",
                    "public",
                    "Authenticated",
                    "Public",
                  ].includes(role.name),
              )
              .map((role: any) => (
                <Option key={role.id} value={role.id.toString()}>
                  {role.name}
                </Option>
              ))}
          </Select>
        </div>

        {/* Table */}
        {loadingInitial ? (
          <div className="flex justify-center items-center h-96">
            <Spin size="large" />
          </div>
        ) : (
          <Table
            columns={columns}
            dataSource={users}
            rowKey={(record) => record.id}
            loading={loadingTable}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: total,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `Total ${total} users`,
            }}
            onChange={handleTableChange}
            scroll={{ x: 1200 }}
            className="shadow-sm rounded"
          />
        )}
      </div>

      <CreateCoordinatorModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          // Refresh table
          fetchUsersWithFilters(
            searchTerm,
            selectedRole,
            pagination.current,
            pagination.pageSize,
            loggedInUserId,
          );

          // Refresh KPI cards
          fetchCoordinatorCounts();

          setCreateOpen(false);
        }}
      />

      <ViewUserModal
        open={viewOpen}
        user={selectedUser}
        onClose={() => {
          setViewOpen(false);
          setSelectedUser(null);
        }}
      />

      <EditUserModal
        open={isEditOpen}
        userDocumentId={editUserId}
        onClose={() => setIsEditOpen(false)}
        onUpdated={() => {
          fetchUsersWithFilters(
            searchTerm,
            selectedRole,
            pagination.current,
            pagination.pageSize,
            loggedInUserId,
          );
          setIsEditOpen(false);
        }}
      />
    </div>
  );
}
