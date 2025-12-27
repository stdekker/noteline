<?php
/**
 * Floating menu button (FAB)
 * Kept in a partial for maintainability.
 */
?>
<button id="app-menu-fab" class="fab-btn" type="button" aria-label="Open menu">
<svg
  width="512"
  height="512"
  viewBox="0 0 512 512"
  xmlns="http://www.w3.org/2000/svg"
  aria-label="Noteline logo"
  role="img"
>

  <!-- Timeline path forming a curvy N -->
  <path
    d="
      M 170 360
      C 170 220, 220 200, 256 256
      C 300 330, 340 320, 340 150
    "
    fill="none"
    stroke="white"
    stroke-width="24"
    stroke-linecap="round"
    stroke-linejoin="round"
  />

  <!-- Start point -->
  <circle
    cx="170"
    cy="360"
    r="32"
    fill="white"
  />

  <!-- End point -->
  <circle
    cx="340"
    cy="150"
    r="32"
    fill="white"
  />
</svg>

</button>


