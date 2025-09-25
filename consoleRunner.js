import { createInterface } from "readline";
import { URL } from "url";
import axios from "axios";

const readline = createInterface({
  input: process.stdin,
  output: process.stdout,
});

const POSTCODES_BASE_URL = "https://api.postcodes.io";
const TFL_BASE_URL = "https://api.tfl.gov.uk";

export default class ConsoleRunner {
  async promptForPostcode() {
    return new Promise((resolve) => {
      readline.question("\nEnter your postcode: ", resolve);
    });
  }

  displayStopPoints(stopPoints) {
    stopPoints.forEach((point) => {
      console.log(point.commonName);
    });
  }

  buildUrl(url, endpoint, parameters) {
    const requestUrl = new URL(endpoint, url);
    parameters.forEach((param) =>
      requestUrl.searchParams.append(param.name, param.value)
    );
    return requestUrl.href;
  }

  async makeGetRequest(baseUrl, endpoint, parameters) {
    const url = this.buildUrl(baseUrl, endpoint, parameters);
    try {
      const res = await axios.get(url);
      const apiResponse = {
        success: true,
        data: res.data,
      };
      return apiResponse;
    } catch (error) {
      const apiResponse = {
        success: false,
        error: error,
      };
      return apiResponse;
    }
  }

  async getLocationForPostCode(postcode) {
    const response = await this.makeGetRequest(
      POSTCODES_BASE_URL,
      `/postcodes/${postcode}`,
      []
    );
    if (response.success) {
      const apiResponse = {
        success: true,
        latitude: response.data.result.latitude,
        longitude: response.data.result.longitude,
      };
      return apiResponse;
    } else {
      console.log("Unable to get postcode data from API");
      throw new Error(response.error);
    }
  }

  parseNearestStopPoints(stopPointsArray, count) {
    const parsedStopPoints = stopPointsArray.map((stop) => {
      return { naptanId: stop.naptanId, commonName: stop.commonName };
    });
    return parsedStopPoints.slice(0, count);
  }

  async getNearestStopPoints(latitude, longitude, count) {
    const response = await this.makeGetRequest(TFL_BASE_URL, `StopPoint`, [
      { name: "stopTypes", value: "NaptanPublicBusCoachTram" },
      { name: "lat", value: latitude },
      { name: "lon", value: longitude },
      { name: "radius", value: 1000 },
      { name: "app_id", value: "" /* Enter your app id here */ },
      { name: "app_key", value: "" /* Enter your app key here */ },
    ]);
    const localStopsPresent = response.data.stopPoints.length > 0;

    if (response.success && localStopsPresent) {
      return this.parseNearestStopPoints(response.data.stopPoints, count);
    } else if (!localStopsPresent) {
      throw new Error("No Local Bus Stops");
    } else {
      console.log(response);
      throw new Error("Error making API request");
    }
  }

  async run() {
    const postcode = await this.promptForPostcode();
    const formattedPostcode = postcode.replace(/\s/g, "");
    const location = await this.getLocationForPostCode(formattedPostcode);
    const stopPoints = await this.getNearestStopPoints(
      location.latitude,
      location.longitude,
      5
    );
    this.displayStopPoints(stopPoints);
  }
}
