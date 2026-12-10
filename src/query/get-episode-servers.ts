import { GET_EPISODE_SERVERS } from "@/constants/query-keys";
import { IEpisodeServers } from "@/types/episodes";
import { useQuery } from "@tanstack/react-query";

const getEpisodeServers = async (episodeId: string): Promise<IEpisodeServers> => {
  const parts = episodeId ? episodeId.replace(/^\//, "").split("/") : [];
  const episodeNo = parts[4] || "1";
  const category = parts[3] === "dub" ? "dub" : "sub";
  return {
    episodeId: episodeId || "",
    episodeNo: episodeNo.split("?")[0],
    sub: category === "sub" ? [{ serverId: 1, serverName: "MovieBox" }] : [],
    dub: category === "dub" ? [{ serverId: 1, serverName: "MovieBox" }] : [],
    raw: [],
  };
};

export const useGetEpisodeServers = (episodeId: string) => {
  return useQuery({
    queryFn: () => getEpisodeServers(episodeId),
    queryKey: [GET_EPISODE_SERVERS, episodeId],
    enabled: !!episodeId,
    refetchOnWindowFocus: false,
  });
};
