import * as core from "@actions/core";
import { setup } from "./setup.js";

async function run(): Promise<void> {
  try {
    await setup();
  } catch (error) {
    if (error instanceof Error) {
      core.setFailed(error.message);
    } else {
      core.setFailed("An unexpected error occurred");
    }
  }
}

run();
