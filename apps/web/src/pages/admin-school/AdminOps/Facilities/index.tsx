import { isAxiosError } from "axios";
import {
  Building2,
  Eye,
  Layers,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  AdminBuilding,
  AdminBuildingStatus,
  AdminFacility,
  AdminFacilityDetailItem,
  AdminFacilityStatus,
} from "../../../../../shared/admin-physical-ops";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useBuildings,
  useDeleteBuilding,
  useDeleteFacility,
  useFacilities,
} from "../../../../hooks/admin-school/useAdminOps";
import AddBuildingModal from "./AddBuildingModal";
import AddSpaceModal from "./AddSpaceModal";

type Translate = ReturnType<typeof useTranslation>["t"];
type FacilitiesTabKey = "buildings" | "spaces";
type DeleteTarget = { id: string; type: "building" | "space" };

interface FacilitiesStats {
  totalBuildings: number;
  totalSpaces: number;
  available: number;
}

interface FacilitiesModalState {
  showAddBuilding: boolean;
  showAddSpace: boolean;
  editBuilding: AdminBuilding | null;
  editSpace: AdminFacility | null;
  detailItem: AdminFacilityDetailItem | null;
  deleteTarget: DeleteTarget | null;
}

interface FacilitiesModalActions {
  openAdd: (tab: FacilitiesTabKey) => void;
  openBuildingEdit: (building: AdminBuilding) => void;
  openSpaceEdit: (space: AdminFacility) => void;
  closeBuildingEditor: () => void;
  closeSpaceEditor: () => void;
  showBuildingDetail: (building: AdminBuilding) => void;
  showSpaceDetail: (space: AdminFacility) => void;
  closeDetail: () => void;
  confirmDelete: (target: DeleteTarget) => void;
  cancelDelete: () => void;
}

interface FacilitiesPageActions {
  deleteSelected: () => void;
  retry: () => void;
}

interface FacilitiesPageModel {
  t: Translate;
  activeTab: FacilitiesTabKey;
  setActiveTab: (tab: FacilitiesTabKey) => void;
  search: string;
  setSearch: (value: string) => void;
  modals: FacilitiesModalState;
  modalActions: FacilitiesModalActions;
  actions: FacilitiesPageActions;
  buildings: AdminBuilding[];
  spaces: AdminFacility[];
  filteredBuildings: AdminBuilding[];
  filteredSpaces: AdminFacility[];
  stats: FacilitiesStats;
  summaryItems: SummaryChipItem[];
  isLoading: boolean;
  isError: boolean;
  isDeleting: boolean;
  isBuildingEditorOpen: boolean;
  isSpaceEditorOpen: boolean;
}

const STATUS_COLORS: Record<AdminBuildingStatus | AdminFacilityStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  under_construction: "bg-amber-50 text-amber-700 border-amber-200",
  renovation: "bg-blue-50 text-blue-700 border-blue-200",
  maintenance: "bg-amber-50 text-amber-700 border-amber-200",
  occupied: "bg-rose-50 text-rose-700 border-rose-200",
  reserved: "bg-purple-50 text-purple-700 border-purple-200",
  decommissioned: "bg-gray-100 text-gray-500 border-gray-200",
};

const TABS: Array<{ key: FacilitiesTabKey; labelKey: string; fallback: string }> = [
  { key: "buildings", labelKey: "admin_ops.buildings", fallback: "Buildings" },
  { key: "spaces", labelKey: "admin_ops.spaces", fallback: "Spaces" },
];

export default function Facilities() {
  const model = useFacilitiesPageModel();

  if (model.isLoading) return <FacilitiesLoading />;

  if (model.isError) {
    return (
      <ErrorState
        message={model.t(
          "admin_ops.physical_ops_load_failed",
          "Failed to load buildings and spaces.",
        )}
        onRetry={model.actions.retry}
      />
    );
  }

  return <FacilitiesView model={model} />;
}

function useFacilitiesPageModel(): FacilitiesPageModel {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<FacilitiesTabKey>("buildings");
  const [search, setSearch] = useState("");
  const [modals, modalActions] = useFacilitiesModals();
  const buildingsQuery = useBuildings();
  const spacesQuery = useFacilities();
  const deleteBuilding = useDeleteBuilding();
  const deleteFacility = useDeleteFacility();
  const buildings = buildingsQuery.data ?? [];
  const spaces = spacesQuery.data ?? [];
  const stats = useFacilitiesStats(buildings, spaces);
  const summaryItems = useFacilitiesSummaryItems(stats, t);
  const actions = useFacilitiesActions({
    t,
    deleteTarget: modals.deleteTarget,
    onDeleteComplete: modalActions.cancelDelete,
    deleteBuilding: deleteBuilding.mutateAsync,
    deleteFacility: deleteFacility.mutateAsync,
    refetchBuildings: buildingsQuery.refetch,
    refetchFacilities: spacesQuery.refetch,
  });

  return {
    t,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    modals,
    modalActions,
    actions,
    buildings,
    spaces,
    filteredBuildings: useFilteredBuildings(buildings, search),
    filteredSpaces: useFilteredSpaces(spaces, search),
    stats,
    summaryItems,
    isLoading: buildingsQuery.isLoading || spacesQuery.isLoading,
    isError: buildingsQuery.isError || spacesQuery.isError,
    isDeleting: deleteBuilding.isPending || deleteFacility.isPending,
    isBuildingEditorOpen: modals.showAddBuilding || Boolean(modals.editBuilding),
    isSpaceEditorOpen: modals.showAddSpace || Boolean(modals.editSpace),
  };
}

function useFacilitiesModals(): [FacilitiesModalState, FacilitiesModalActions] {
  const [showAddBuilding, setShowAddBuilding] = useState(false);
  const [showAddSpace, setShowAddSpace] = useState(false);
  const [editBuilding, setEditBuilding] = useState<AdminBuilding | null>(null);
  const [editSpace, setEditSpace] = useState<AdminFacility | null>(null);
  const [detailItem, setDetailItem] = useState<AdminFacilityDetailItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  return [
    { showAddBuilding, showAddSpace, editBuilding, editSpace, detailItem, deleteTarget },
    {
      openAdd: (tab) => openAddEditor(tab, setShowAddBuilding, setShowAddSpace),
      openBuildingEdit: setEditBuilding,
      openSpaceEdit: setEditSpace,
      closeBuildingEditor: () => closeBuildingEditor(setShowAddBuilding, setEditBuilding),
      closeSpaceEditor: () => closeSpaceEditor(setShowAddSpace, setEditSpace),
      showBuildingDetail: (building) => setDetailItem({ ...building, _type: "building" }),
      showSpaceDetail: (space) => setDetailItem({ ...space, _type: "space" }),
      closeDetail: () => setDetailItem(null),
      confirmDelete: setDeleteTarget,
      cancelDelete: () => setDeleteTarget(null),
    },
  ];
}

function useFacilitiesStats(buildings: AdminBuilding[], spaces: AdminFacility[]) {
  return useMemo<FacilitiesStats>(
    () => ({
      totalBuildings: buildings.length,
      totalSpaces: spaces.length,
      available: spaces.filter((space) => space.status === "available").length,
    }),
    [buildings, spaces],
  );
}

function useFacilitiesSummaryItems(stats: FacilitiesStats, t: Translate) {
  return useMemo<SummaryChipItem[]>(
    () => [
      {
        key: "buildings",
        label: t("admin_ops.buildings", "Buildings"),
        value: stats.totalBuildings,
        icon: Building2,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
      {
        key: "spaces",
        label: t("admin_ops.spaces", "Spaces"),
        value: stats.totalSpaces,
        icon: Layers,
        iconClassName: "text-violet-600",
        iconContainerClassName: "bg-violet-50",
        surfaceClassName: "ring-violet-100",
      },
      {
        key: "available",
        label: t("admin_ops.space_status.available", "Available"),
        value: stats.available,
        icon: MapPin,
        iconClassName: "text-emerald-600",
        iconContainerClassName: "bg-emerald-50",
        surfaceClassName: "ring-emerald-100",
      },
    ],
    [stats.available, stats.totalBuildings, stats.totalSpaces, t],
  );
}

function useFilteredBuildings(buildings: AdminBuilding[], search: string) {
  return useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return buildings;
    return buildings.filter((building) => matchesBuildingSearch(building, query));
  }, [buildings, search]);
}

function useFilteredSpaces(spaces: AdminFacility[], search: string) {
  return useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return spaces;
    return spaces.filter((space) => matchesSpaceSearch(space, query));
  }, [spaces, search]);
}

function useFacilitiesActions({
  t,
  deleteTarget,
  onDeleteComplete,
  deleteBuilding,
  deleteFacility,
  refetchBuildings,
  refetchFacilities,
}: {
  t: Translate;
  deleteTarget: DeleteTarget | null;
  onDeleteComplete: () => void;
  deleteBuilding: (id: string) => Promise<string>;
  deleteFacility: (id: string) => Promise<string>;
  refetchBuildings: () => Promise<unknown>;
  refetchFacilities: () => Promise<unknown>;
}): FacilitiesPageActions {
  const deleteSelected = () => {
    if (!deleteTarget) return;
    const mutation = deleteTarget.type === "building" ? deleteBuilding : deleteFacility;
    mutation(deleteTarget.id)
      .then(() => {
        toast.success(t("admin_ops.physical_ops_deleted", "Deleted successfully"));
        onDeleteComplete();
      })
      .catch((error: unknown) => {
        toast.error(
          mutationErrorMessage(
            error,
            t("admin_ops.physical_ops_delete_failed", "Failed to delete"),
          ),
        );
      });
  };
  const retry = () => {
    refetchBuildings();
    refetchFacilities();
  };

  return { deleteSelected, retry };
}

function FacilitiesLoading() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function FacilitiesView({ model }: { model: FacilitiesPageModel }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-3 md:gap-4"
    >
      <SummaryChipStrip items={model.summaryItems} />
      <FacilitiesPanel model={model} />
      <FacilityDetailDrawer
        item={model.modals.detailItem}
        onClose={model.modalActions.closeDetail}
        t={model.t}
      />
      <FacilitiesEditors model={model} />
      <FacilitiesDeleteConfirm model={model} />
    </motion.div>
  );
}

function FacilitiesPanel({ model }: { model: FacilitiesPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100/80 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <FacilityTabs model={model} />
      <FacilitiesHeader model={model} />
      <FacilitiesSearch model={model} />
      <FacilitiesContent model={model} />
    </div>
  );
}

function FacilityTabs({ model }: { model: FacilitiesPageModel }) {
  return (
    <div className="mb-4 flex shrink-0 flex-wrap gap-1.5">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => model.setActiveTab(tab.key)}
          className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
            model.activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {model.t(tab.labelKey, tab.fallback)}
        </button>
      ))}
    </div>
  );
}

function FacilitiesHeader({ model }: { model: FacilitiesPageModel }) {
  return (
    <div className="mb-4 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{activeTabTitle(model)}</h2>
        <p className="mt-0.5 text-sm text-gray-500">{activeTabSummary(model)}</p>
      </div>
      <button
        type="button"
        onClick={() => model.modalActions.openAdd(model.activeTab)}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {model.activeTab === "buildings"
          ? model.t("admin_ops.add_building", "Add Building")
          : model.t("admin_ops.add_space", "Add Space")}
      </button>
    </div>
  );
}

function FacilitiesSearch({ model }: { model: FacilitiesPageModel }) {
  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        placeholder={model.t("common.search", "Search...")}
        value={model.search}
        onChange={(event) => model.setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function FacilitiesContent({ model }: { model: FacilitiesPageModel }) {
  if (model.activeTab === "spaces") return <SpacesTable model={model} />;
  return <BuildingsGrid model={model} />;
}

function BuildingsGrid({ model }: { model: FacilitiesPageModel }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="grid grid-cols-1 gap-4 pb-4 md:grid-cols-2 lg:grid-cols-3">
        {model.filteredBuildings.length > 0 ? (
          model.filteredBuildings.map((building) => (
            <BuildingCard key={building.id} building={building} model={model} />
          ))
        ) : (
          <EmptyGridState message={model.t("admin_ops.no_buildings_found", "No buildings found")} />
        )}
      </div>
    </div>
  );
}

function BuildingCard({
  building,
  model,
}: {
  building: AdminBuilding;
  model: FacilitiesPageModel;
}) {
  return (
    <div className="group flex flex-col rounded-2xl border border-gray-200 bg-white p-5 transition-all hover:border-indigo-300 hover:shadow-md">
      <BuildingCardHeader building={building} t={model.t} />
      <BuildingCardLocation building={building} />
      <BuildingCardFacts building={building} t={model.t} />
      <BuildingCardActions building={building} model={model} />
    </div>
  );
}

function BuildingCardHeader({ building, t }: { building: AdminBuilding; t: Translate }) {
  return (
    <div className="mb-3 flex items-start justify-between">
      <div>
        <span className="mb-2 inline-block rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
          {building.code || t("common.not_available", "N/A")}
        </span>
        <h3 className="text-lg font-bold text-gray-900">{building.name}</h3>
      </div>
      <StatusBadge
        status={building.status}
        label={t(`admin_ops.building_status.${building.status}`, formatStatus(building.status))}
      />
    </div>
  );
}

function BuildingCardLocation({ building }: { building: AdminBuilding }) {
  if (!building.address) return null;

  return (
    <div className="mb-2 flex items-center gap-1 text-sm text-gray-500">
      <MapPin className="h-3 w-3" />
      {building.address}
    </div>
  );
}

function BuildingCardFacts({ building, t }: { building: AdminBuilding; t: Translate }) {
  return (
    <div className="mb-4 grid grid-cols-3 gap-2 text-xs text-gray-600">
      <BuildingFact label={t("admin_ops.floors", "Floors")}>
        {building.floors ?? t("common.empty_dash", "-")}
      </BuildingFact>
      <BuildingFact label={t("admin_ops.type", "Type")}>
        {building.building_type
          ? t(`admin_ops.building_types.${building.building_type}`, building.building_type)
          : t("common.empty_dash", "-")}
      </BuildingFact>
      <BuildingFact label={t("admin_ops.area", "Area")}>
        {formatArea(building.area_sqft, t)}
      </BuildingFact>
    </div>
  );
}

function BuildingFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="block text-gray-400">{label}</span>
      {children}
    </div>
  );
}

function BuildingCardActions({
  building,
  model,
}: {
  building: AdminBuilding;
  model: FacilitiesPageModel;
}) {
  return (
    <div className="mt-auto flex gap-2 border-t border-gray-100 pt-3">
      <button
        type="button"
        onClick={() => model.modalActions.showBuildingDetail(building)}
        className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-gray-50 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100"
        aria-label={model.t("common.view", "View")}
      >
        <Eye className="h-3 w-3" />
        {model.t("common.view", "View")}
      </button>
      <IconAction
        label={model.t("common.edit", "Edit")}
        onClick={() => model.modalActions.openBuildingEdit(building)}
      >
        <Pencil className="h-3 w-3" />
      </IconAction>
      <IconAction
        label={model.t("common.delete", "Delete")}
        onClick={() => model.modalActions.confirmDelete({ id: building.id, type: "building" })}
        className="hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 className="h-3 w-3" />
      </IconAction>
    </div>
  );
}

function SpacesTable({ model }: { model: FacilitiesPageModel }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <SpacesTableHead t={model.t} />
        <SpacesTableBody model={model} />
      </table>
    </div>
  );
}

function SpacesTableHead({ t }: { t: Translate }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        <HeaderCell>{t("common.name", "Name")}</HeaderCell>
        <HeaderCell className="hidden md:table-cell">{t("admin_ops.type", "Type")}</HeaderCell>
        <HeaderCell>{t("admin_ops.capacity", "Capacity")}</HeaderCell>
        <HeaderCell className="hidden lg:table-cell">
          {t("admin_ops.location", "Location")}
        </HeaderCell>
        <HeaderCell>{t("admin_ops.status", "Status")}</HeaderCell>
        <HeaderCell>{t("common.actions", "Actions")}</HeaderCell>
      </tr>
    </thead>
  );
}

function HeaderCell({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <th
      scope="col"
      className={`border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${className ?? ""}`}
    >
      {children}
    </th>
  );
}

function SpacesTableBody({ model }: { model: FacilitiesPageModel }) {
  return (
    <tbody className="divide-y divide-gray-100">
      {model.filteredSpaces.length > 0 ? (
        model.filteredSpaces.map((space) => <SpaceRow key={space.id} space={space} model={model} />)
      ) : (
        <tr>
          <td colSpan={6} className="py-12 text-center text-gray-400">
            {model.t("admin_ops.no_spaces_found", "No spaces found")}
          </td>
        </tr>
      )}
    </tbody>
  );
}

function SpaceRow({ space, model }: { space: AdminFacility; model: FacilitiesPageModel }) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="px-4 py-3 text-sm font-medium text-gray-900">{space.name}</td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
        {space.type
          ? model.t(`admin_ops.space_types.${space.type}`, space.type)
          : model.t("common.empty_dash", "-")}
      </td>
      <td className="px-4 py-3 text-sm font-medium text-gray-900">
        {space.capacity ?? model.t("common.empty_dash", "-")}
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 lg:table-cell">
        {space.location || model.t("common.empty_dash", "-")}
      </td>
      <td className="px-4 py-3">
        <StatusBadge
          status={space.status}
          label={model.t(`admin_ops.space_status.${space.status}`, formatStatus(space.status))}
        />
      </td>
      <td className="px-4 py-3">
        <SpaceRowActions space={space} model={model} />
      </td>
    </tr>
  );
}

function SpaceRowActions({ space, model }: { space: AdminFacility; model: FacilitiesPageModel }) {
  return (
    <div className="flex gap-1">
      <TableIconAction
        label={model.t("common.view", "View")}
        onClick={() => model.modalActions.showSpaceDetail(space)}
      >
        <Eye className="h-4 w-4 text-gray-500" />
      </TableIconAction>
      <TableIconAction
        label={model.t("common.edit", "Edit")}
        onClick={() => model.modalActions.openSpaceEdit(space)}
        className="hover:bg-indigo-50"
      >
        <Pencil className="h-4 w-4 text-indigo-500" />
      </TableIconAction>
      <TableIconAction
        label={model.t("common.delete", "Delete")}
        onClick={() => model.modalActions.confirmDelete({ id: space.id, type: "space" })}
        className="hover:bg-red-50"
      >
        <Trash2 className="h-4 w-4 text-red-400" />
      </TableIconAction>
    </div>
  );
}

function FacilityDetailDrawer({
  item,
  onClose,
  t,
}: {
  item: AdminFacilityDetailItem | null;
  onClose: () => void;
  t: Translate;
}) {
  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <FacilityDetailPanel item={item} onClose={onClose} t={t} />
    </div>
  );
}

function FacilityDetailPanel({
  item,
  onClose,
  t,
}: {
  item: AdminFacilityDetailItem;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-labelledby="facility-detail-title"
      className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
    >
      <FacilityDetailHeader item={item} onClose={onClose} t={t} />
      <div className="space-y-4 p-6">
        {item._type === "building" ? (
          <BuildingDetailContent building={item} t={t} />
        ) : (
          <SpaceDetailContent space={item} t={t} />
        )}
      </div>
    </aside>
  );
}

function FacilityDetailHeader({
  item,
  onClose,
  t,
}: {
  item: AdminFacilityDetailItem;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="facility-detail-title" className="text-lg font-bold">
          {item._type === "building"
            ? t("admin_ops.building_details", "Building Details")
            : t("admin_ops.space_details", "Space Details")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl p-2 hover:bg-white/10"
          aria-label={t("common.close", "Close")}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="text-xl font-bold">{item.name}</div>
    </div>
  );
}

function BuildingDetailContent({ building, t }: { building: AdminBuilding; t: Translate }) {
  return (
    <div className="grid grid-cols-2 gap-4 text-sm">
      <DetailValue label={t("admin_ops.code", "Code")}>
        {building.code || t("common.empty_dash", "-")}
      </DetailValue>
      <DetailValue label={t("admin_ops.type", "Type")}>
        {buildingTypeLabel(building, t)}
      </DetailValue>
      <DetailValue label={t("admin_ops.floors", "Floors")}>
        {building.floors ?? t("common.empty_dash", "-")}
      </DetailValue>
      <DetailValue label={t("admin_ops.area", "Area")}>
        {formatArea(building.area_sqft, t)}
      </DetailValue>
      <DetailValue label={t("admin_ops.year_built", "Year Built")}>
        {building.year_built ?? t("common.empty_dash", "-")}
      </DetailValue>
      <DetailValue label={t("admin_ops.status", "Status")}>
        <StatusBadge
          status={building.status}
          label={t(`admin_ops.building_status.${building.status}`, formatStatus(building.status))}
        />
      </DetailValue>
      {building.address ? (
        <FullWidthDetail label={t("admin_ops.address", "Address")}>
          {building.address}
        </FullWidthDetail>
      ) : null}
      {building.description ? (
        <FullWidthDetail label={t("admin_ops.description", "Description")}>
          <p className="rounded-xl bg-gray-50 p-3 text-gray-700">{building.description}</p>
        </FullWidthDetail>
      ) : null}
    </div>
  );
}

function SpaceDetailContent({ space, t }: { space: AdminFacility; t: Translate }) {
  return (
    <div className="grid grid-cols-2 gap-4 text-sm">
      <DetailValue label={t("admin_ops.type", "Type")}>{spaceTypeLabel(space, t)}</DetailValue>
      <DetailValue label={t("admin_ops.capacity", "Capacity")}>
        {space.capacity ?? t("common.empty_dash", "-")}
      </DetailValue>
      <DetailValue label={t("admin_ops.location", "Location")}>
        {space.location || t("common.empty_dash", "-")}
      </DetailValue>
      <DetailValue label={t("admin_ops.status", "Status")}>
        <StatusBadge
          status={space.status}
          label={t(`admin_ops.space_status.${space.status}`, formatStatus(space.status))}
        />
      </DetailValue>
    </div>
  );
}

function DetailValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="mb-1 block text-xs uppercase text-gray-400">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

function FullWidthDetail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="col-span-2">
      <span className="mb-1 block text-xs uppercase text-gray-400">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

function FacilitiesEditors({ model }: { model: FacilitiesPageModel }) {
  return (
    <>
      {model.isBuildingEditorOpen ? (
        <AddBuildingModal
          isOpen={model.isBuildingEditorOpen}
          building={model.modals.editBuilding}
          onClose={model.modalActions.closeBuildingEditor}
        />
      ) : null}
      {model.isSpaceEditorOpen ? (
        <AddSpaceModal
          isOpen={model.isSpaceEditorOpen}
          facility={model.modals.editSpace}
          onClose={model.modalActions.closeSpaceEditor}
        />
      ) : null}
    </>
  );
}

function FacilitiesDeleteConfirm({ model }: { model: FacilitiesPageModel }) {
  return (
    <ConfirmModal
      isOpen={Boolean(model.modals.deleteTarget)}
      title={model.t("common.delete", "Delete")}
      message={model.t(
        "admin_ops.delete_physical_ops_confirm",
        "Are you sure? This action cannot be undone.",
      )}
      onConfirm={model.actions.deleteSelected}
      onCancel={model.modalActions.cancelDelete}
      loading={model.isDeleting}
    />
  );
}

function StatusBadge({
  status,
  label,
}: {
  status: AdminBuildingStatus | AdminFacilityStatus;
  label: string;
}) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[status]}`}
    >
      {label}
    </span>
  );
}

function IconAction({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 ${className ?? ""}`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

function TableIconAction({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg p-1.5 hover:bg-gray-100 ${className ?? ""}`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

function EmptyGridState({ message }: { message: string }) {
  return (
    <div className="col-span-full rounded-2xl border-2 border-dashed border-gray-100 py-12 text-center text-gray-400">
      {message}
    </div>
  );
}

function activeTabTitle(model: FacilitiesPageModel) {
  return model.activeTab === "buildings"
    ? model.t("admin_ops.buildings", "Buildings")
    : model.t("admin_ops.spaces_rooms", "Spaces & Rooms");
}

function activeTabSummary(model: FacilitiesPageModel) {
  return model.activeTab === "buildings"
    ? model.t("admin_ops.building_count", "{{count}} buildings", { count: model.buildings.length })
    : model.t("admin_ops.space_count", "{{count}} spaces", { count: model.spaces.length });
}

function openAddEditor(
  tab: FacilitiesTabKey,
  setShowAddBuilding: (value: boolean) => void,
  setShowAddSpace: (value: boolean) => void,
) {
  if (tab === "buildings") {
    setShowAddBuilding(true);
    return;
  }
  setShowAddSpace(true);
}

function closeBuildingEditor(
  setShowAddBuilding: (value: boolean) => void,
  setEditBuilding: (value: AdminBuilding | null) => void,
) {
  setShowAddBuilding(false);
  setEditBuilding(null);
}

function closeSpaceEditor(
  setShowAddSpace: (value: boolean) => void,
  setEditSpace: (value: AdminFacility | null) => void,
) {
  setShowAddSpace(false);
  setEditSpace(null);
}

function matchesBuildingSearch(building: AdminBuilding, query: string) {
  return (
    building.name.toLowerCase().includes(query) || building.code?.toLowerCase().includes(query)
  );
}

function matchesSpaceSearch(space: AdminFacility, query: string) {
  return space.name.toLowerCase().includes(query) || space.type?.toLowerCase().includes(query);
}

function buildingTypeLabel(building: AdminBuilding, t: Translate) {
  if (!building.building_type) return t("common.empty_dash", "-");
  return t(`admin_ops.building_types.${building.building_type}`, building.building_type);
}

function spaceTypeLabel(space: AdminFacility, t: Translate) {
  if (!space.type) return t("common.empty_dash", "-");
  return t(`admin_ops.space_types.${space.type}`, space.type);
}

function formatArea(area: number | null, t: Translate) {
  if (area === null) return t("common.empty_dash", "-");
  return t("admin_ops.area_sqft_value", "{{area}} sq ft", { area: area.toLocaleString() });
}

function formatStatus(status: AdminBuildingStatus | AdminFacilityStatus) {
  return status.split("_").join(" ").split("-").join(" ");
}

function mutationErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}
