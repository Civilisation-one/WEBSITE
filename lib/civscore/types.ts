export interface CivScoreSourceNode {
  country_id?: unknown;
  country_name?: unknown;
  iso2?: unknown;
  status?: unknown;
  cv_score?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  node_id?: unknown;
  node_name?: unknown;
  node_type?: unknown;
  lat?: unknown;
  lng?: unknown;
}

export interface CivScoreNode {
  id: string;
  name: string;
  nodeName: string | null;
  iso2: string | null;
  latitude: number;
  longitude: number;
  nodeType: string;
  status: string | null;
  score: number | null;
}
