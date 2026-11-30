// Données en dur : dans le produit, elles viendront du serveur.

export const WORKFLOWS = [
  {
    id: "wf_1",
    name: "New mail: send the subject",
    enabled: true,
    lastRun: {
      date: "2026-11-27 18:04",
      status: "success",
      nodes: ["trigger: new mail", "node_1: send action.subject"],
    },
  },
  {
    id: "wf_2",
    name: "New mail: send the sender",
    enabled: false,
    lastRun: {
      date: "2026-11-26 09:12",
      status: "failed",
      nodes: ["trigger: new mail", "node_1: send action.from (error)"],
    },
  },
];
