import { Injectable } from '@angular/core';

export interface AppConfig {
  apiUrl: string;
  adminUrl: string;
}

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private config: AppConfig = { apiUrl: '', adminUrl: '' };

  load(): Promise<void> {
    return fetch('/config.json')
      .then((res) => res.json())
      .then((config: AppConfig) => {
        this.config = config;
      });
  }

  get apiUrl(): string {
    return this.config.apiUrl;
  }

  get adminUrl(): string {
    return this.config.adminUrl;
  }
}
