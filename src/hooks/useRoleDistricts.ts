import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useUser } from "../contexts/UserContext";

const toList = (response: any): any[] => {
  if (Array.isArray(response)) return response;
  for (const key of ["data", "result", "Data"]) {
    if (Array.isArray(response?.[key])) return response[key];
  }
  return [];
};

const getJson = async (url: string) => {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

/**
 * Districts the logged-in user may report on (rep_roles_cct_new -> province_detail_master).
 *
 * The login payload does not carry a RoleId, so the role(s) are looked up by EPF number from
 * /api/userrole (the same call the sidebar uses). A user can hold several roles, so the
 * districts of every role are loaded and merged. Use this in any report that needs a
 * district dropdown instead of reading `user.RoleId`, which is normally empty.
 */
export const useRoleDistricts = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();
  const roleId = (user?.RoleId || "").trim();

  const [districts, setDistricts] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!epfNo && !roleId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        let roleIds: string[] = roleId ? [roleId] : [];

        if (roleIds.length === 0) {
          const roleJson = await getJson(`/misapi/api/userrole/${encodeURIComponent(epfNo)}`);
          if (roleJson?.errorMessage) throw new Error(roleJson.errorMessage);
          roleIds = [
            ...new Set(
              toList(roleJson)
                .map((r: any) => String(r?.RoleId ?? r?.roleId ?? "").trim())
                .filter(Boolean)
            ),
          ];
        }

        const lists = await Promise.all(
          roleIds.map(async (id) =>
            toList(
              await getJson(
                `/misapi/api/constructioncompleted/lookups/districts/${encodeURIComponent(id)}`
              )
            )
              .map((d: any) => String(d).trim())
              .filter(Boolean)
          )
        );

        if (cancelled) return;
        setDistricts([...new Set(lists.flat())].sort((a, b) => a.localeCompare(b)));
      } catch {
        if (!cancelled) toast.error("Failed to load districts.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [epfNo, roleId]);

  return { districts, loading };
};
