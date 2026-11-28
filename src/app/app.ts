import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Toasts } from './shared/components/toasts/toasts';

@Component({
  imports: [RouterOutlet, Toasts],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {}
