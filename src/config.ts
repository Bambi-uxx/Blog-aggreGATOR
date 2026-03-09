import fs from "fs";
import os from "os";
import path from "path";

export type Config = {
  dbUrl: string;
  currentUserName?: string;
};

function getConfigFilePath(): string {
  return path.join(os.homedir(), ".gatorconfig.json");
}

function validateConfig(rawConfig: any) : Config {
  if (typeof rawConfig.db_url !== "string") {
    throw new Error("Invalid config: missing db_url");
  }

  const cfg: Config = { dbUrl: rawConfig.db_url };

  if (typeof rawConfig.current_user_name === "string") {
    cfg.currentUserName = rawConfig.current_user_name;
  }
  return cfg;
}

function writeConfig(cfg: Config) : void {
  const raw = {
    db_url: cfg.dbUrl,
    current_user_name: cfg.currentUserName,
  };

  fs.writeFileSync(getConfigFilePath(), JSON.stringify(raw, null, 2), { encoding: "utf-8" });
}

export function readConfig(): Config {
  const content = fs.readFileSync(getConfigFilePath(), { encoding: "utf-8" });
  return validateConfig(JSON.parse(content));
}

export function setUser(username: string): void {
  const cfg = readConfig();
  cfg.currentUserName = username;
  writeConfig(cfg);
}
