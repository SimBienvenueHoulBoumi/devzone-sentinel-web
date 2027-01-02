import { describe, expect, it } from "vitest";
import type { Cluster } from "@/models";
import { chosenCluster } from "./chosen-cluster";

function cluster(id: string, change: Partial<Cluster> = {}): Cluster {
  return {
    id,
    name: id,
    environment: "dev",
    status: "connected",
    lastSeen: null,
    kubeVersion: "",
    nodes: [],
    ...change,
  };
}

const home = cluster("home", { current: true });
const lab = cluster("lab");

describe("chosenCluster", () => {
  it("starts with the cluster of the console", () => {
    expect(chosenCluster([lab, home], "")).toEqual({
      cluster: home,
      own: true,
      lost: false,
    });
  });

  it("keeps the choice, even offline", () => {
    const offline = cluster("lab", { status: "unreachable" });
    expect(chosenCluster([home, offline], "lab")).toEqual({
      cluster: offline,
      own: false,
      lost: false,
    });
  });

  it("says that the chosen cluster is gone", () => {
    expect(chosenCluster([home], "lab")).toMatchObject({
      cluster: home,
      lost: true,
    });
  });

  it("takes a single cluster for the one of the console on an older platform", () => {
    expect(chosenCluster([lab], "")).toMatchObject({ cluster: lab, own: true });
  });

  it("does not guess among several on an older platform", () => {
    const pending = cluster("new", { status: "pending" });
    expect(chosenCluster([pending, lab], "")).toEqual({
      cluster: lab,
      own: false,
      lost: false,
    });
  });

  it("has nothing to show without a cluster", () => {
    expect(chosenCluster([], "lab")).toEqual({
      cluster: null,
      own: false,
      lost: false,
    });
  });
});
