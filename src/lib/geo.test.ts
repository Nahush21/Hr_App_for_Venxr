import { describe, expect, it } from "vitest";
import { autoCheckoutDue, distanceMetres, formatDistance, geoErrorMessage, osmEmbedUrl, outsideAllOffices, parseCoordinatePair, parseOffice } from "./geo";

describe("parseOffice", () => {
  const valid = { name: " Pune HQ ", latitude: "18.5204", longitude: "73.8567", radius_m: "150" };

  it("accepts a valid office and trims the name", () => {
    expect(parseOffice(valid)).toEqual({
      office: { name: "Pune HQ", latitude: 18.5204, longitude: 73.8567, radius_m: 150 },
      errors: [],
    });
  });

  it("rejects blank names, out-of-range coordinates and bad radii", () => {
    const { errors } = parseOffice({ name: " ", latitude: "95", longitude: "", radius_m: "10" });
    expect(errors).toHaveLength(4);
  });

  it("accepts comma decimals from some phone keyboards", () => {
    expect(parseOffice({ ...valid, latitude: "18,5204", longitude: "73,8567" }).office?.latitude).toBe(18.5204);
  });

  it("accepts the radius limits exactly and rejects fractions", () => {
    expect(parseOffice({ ...valid, radius_m: "25" }).errors).toEqual([]);
    expect(parseOffice({ ...valid, radius_m: "5000" }).errors).toEqual([]);
    expect(parseOffice({ ...valid, radius_m: "150.5" }).errors).toHaveLength(1);
  });
});

describe("distanceMetres", () => {
  it("is zero for the same point", () => {
    expect(distanceMetres({ lat: 18.52, lng: 73.85 }, { lat: 18.52, lng: 73.85 })).toBe(0);
  });

  it("matches a known distance (Pune to Mumbai ≈ 120 km)", () => {
    const d = distanceMetres({ lat: 18.5204, lng: 73.8567 }, { lat: 19.076, lng: 72.8777 });
    expect(d).toBeGreaterThan(115000);
    expect(d).toBeLessThan(125000);
  });

  it("measures ~111 m for 0.001° of latitude", () => {
    const d = distanceMetres({ lat: 18.52, lng: 73.85 }, { lat: 18.521, lng: 73.85 });
    expect(Math.round(d)).toBe(111);
  });
});

describe("formatDistance", () => {
  it("uses metres below 1 km and km above", () => {
    expect(formatDistance(87.4)).toBe("87 m");
    expect(formatDistance(1234)).toBe("1.2 km");
  });
});

describe("geoErrorMessage", () => {
  it("gives platform-specific steps when location is denied", () => {
    expect(geoErrorMessage("denied", true)).toContain("Location Services");
    expect(geoErrorMessage("denied", false)).toContain("Chrome");
  });
});

describe("parseCoordinatePair", () => {
  it("reads coordinates copied from Google Maps", () => {
    expect(parseCoordinatePair("18.5204, 73.8567")).toEqual({ lat: 18.5204, lng: 73.8567 });
    expect(parseCoordinatePair(" 18.5204 73.8567 ")).toEqual({ lat: 18.5204, lng: 73.8567 });
  });

  it("ignores anything that isn't a valid pair", () => {
    expect(parseCoordinatePair("18.5204")).toBeNull();
    expect(parseCoordinatePair("Pune office")).toBeNull();
    expect(parseCoordinatePair("95, 73")).toBeNull();
  });
});

describe("outsideAllOffices", () => {
  const offices = [
    { latitude: 18.52, longitude: 73.85, radius_m: 150 },
    { latitude: 19.07, longitude: 72.87, radius_m: 150 },
  ];

  it("is false at an office and true well away from all of them", () => {
    expect(outsideAllOffices({ lat: 18.5205, lng: 73.85, accuracy: 20 }, offices)).toBe(false);
    expect(outsideAllOffices({ lat: 18.54, lng: 73.85, accuracy: 20 }, offices)).toBe(true);
  });

  it("gives the benefit of the doubt within GPS error", () => {
    // ≈167 m from the centre: outside a 150 m radius, but not by more than the 60 m error.
    expect(outsideAllOffices({ lat: 18.5215, lng: 73.85, accuracy: 60 }, offices)).toBe(false);
  });

  it("ignores imprecise readings and the no-office case", () => {
    expect(outsideAllOffices({ lat: 18.54, lng: 73.85, accuracy: 150 }, offices)).toBeNull();
    expect(outsideAllOffices({ lat: 18.54, lng: 73.85, accuracy: 20 }, [])).toBeNull();
  });
});

describe("autoCheckoutDue", () => {
  const t0 = Date.parse("2026-12-10T10:00:00Z");
  it("fires at 30 minutes, not before", () => {
    expect(autoCheckoutDue(t0, t0 + 29 * 60000)).toBe(false);
    expect(autoCheckoutDue(t0, t0 + 30 * 60000)).toBe(true);
    expect(autoCheckoutDue(null, t0 + 90 * 60000)).toBe(false);
  });
});

describe("osmEmbedUrl", () => {
  it("builds an OpenStreetMap embed URL scaled around radius", () => {
    const url = osmEmbedUrl(18.5204, 73.8567, 150);
    expect(url).toContain("openstreetmap.org/export/embed.html");
    expect(url).toContain("marker=18.520400,73.856700");
    expect(osmEmbedUrl(999, 73.85)).toBeNull();
  });
});
