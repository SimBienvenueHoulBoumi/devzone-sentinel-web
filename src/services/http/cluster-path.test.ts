import { describe, expect, it } from "vitest";
import { parseChosenCluster } from "../chosen-cluster";
import { clusterPath } from "./cluster-path";

describe("clusterPath", () => {
  it("names the cluster, and changes nothing for the one of the console", () => {
    expect(clusterPath("/api/apps", "")).toBe("/api/apps");
    expect(clusterPath("/api/apps", "c2")).toBe("/api/apps?cluster=c2");
    expect(clusterPath("/api/events?limit=5", "c2")).toBe(
      "/api/events?limit=5&cluster=c2",
    );
  });
});

describe("parseChosenCluster", () => {
  it("takes only what looks like an identifier", () => {
    expect(parseChosenCluster("04f02c-12_3")).toBe("04f02c-12_3");
    for (const value of [undefined, "", "a b", "../x", "a".repeat(129)]) {
      expect(parseChosenCluster(value)).toBe("");
    }
  });
});
