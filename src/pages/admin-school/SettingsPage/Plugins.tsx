import { Loader2, Power, Puzzle } from "lucide-react";
import { motion } from "motion/react";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../../lib/api-client";
import ErrorState from "../../../components/ErrorState";

interface PluginManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  active: boolean;
}

export default function Plugins(): React.ReactElement {
  const queryClient = useQueryClient();
  const [toggling, setToggling] = useState<string | null>(null);

  const { data: plugins, isLoading, isError } = useQuery<PluginManifest[]>({
    queryKey: ["plugins"],
    queryFn: async () => {
      const { data } = await apiClient.get("/settings/plugins");
      return data.data;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { data } = await apiClient.post(`/settings/plugins/${id}/toggle`, {
        active,
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plugins"] });
      toast.success("Plugin status updated");
    },
    onError: () => {
      toast.error("Failed to update plugin");
    },
    onSettled: () => setToggling(null),
  });

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-6 max-w-4xl"
    >
      <div className="mb-8">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Puzzle className="w-5 h-5 text-indigo-500" />
          Plugins & Extensions
        </h2>
        <p className="text-gray-500 text-sm mt-1">
          Manage system extensions, third-party integrations, and dynamic micro-apps.
        </p>
      </div>

      <div className="grid gap-4">
        {plugins?.map((plugin) => (
          <div
            key={plugin.id}
            className="bg-white border text-start border-gray-200 rounded-2xl p-5 flex items-center justify-between shadow-sm hover:border-gray-300 transition-colors"
          >
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-gray-900">{plugin.name}</h3>
                <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md font-medium border border-gray-200">
                  v{plugin.version}
                </span>
                {plugin.active && (
                  <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-md font-medium border border-emerald-100 flex items-center gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    Running
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500 mb-2 max-w-2xl">
                {plugin.description}
              </p>
              <div className="text-xs text-gray-400">
                Author: <span className="font-medium text-gray-600">{plugin.author}</span> • ID: <code className="bg-gray-100 px-1 py-0.5 rounded text-gray-600">{plugin.id}</code>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  setToggling(plugin.id);
                  toggleMutation.mutate({ id: plugin.id, active: !plugin.active });
                }}
                disabled={toggling === plugin.id}
                className={`p-2 rounded-xl transition-all disabled:opacity-50 flex items-center gap-2 ${
                  plugin.active 
                    ? "text-red-600 bg-red-50 hover:bg-red-100" 
                    : "text-emerald-600 bg-emerald-50 hover:bg-emerald-100"
                }`}
              >
                {toggling === plugin.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Power className="w-4 h-4" />
                )}
                <span className="text-sm font-medium pr-1">
                  {plugin.active ? "Stop Plugin" : "Start Plugin"}
                </span>
              </button>
            </div>
          </div>
        ))}

        {(plugins?.length === 0) && (
           <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-2xl">
             <Puzzle className="w-8 h-8 text-gray-300 mx-auto mb-3" />
             <h3 className="text-gray-900 font-medium mb-1">No Plugins Found</h3>
             <p className="text-gray-500 text-sm">Add plugins to the backend/plugins directory to see them here.</p>
           </div>
        )}
      </div>
    </motion.div>
  );
}
