export interface DatabaseRecordCountsDto {
  topics: number;
  aspects: number;
  categories: number;
  articles: number;
  users: number;
  students: number;
  classroomSessions: number;
}

export interface DatabaseStatusReportDto {
  canConnect: boolean;
  provider?: string | null;
  appliedMigrations: string[];
  recordCounts?: DatabaseRecordCountsDto | null;
}

export interface ConfigEnvironmentInfoDto {
  environmentName: string;
  applicationName: string;
  isDevelopment: boolean;
  isStaging: boolean;
  isProduction: boolean;
  features: {
    applicationTitle: string;
    environmentBanner: string;
    enableSwagger: boolean;
    enableDetailedErrors: boolean;
    enableAutoMigration: boolean;
    configVersion: string;
    defaultPageSize: number;
  };
}

export interface ConfigOptionsReportDto {
  environmentName: string;
  databaseProvider: string;
  maskedConnectionString: string;
  contentRootPath: string;
  webRootPath: string;
  optionsPatternComparison?: Record<string, unknown>;
}
