CREATE TABLE `post_image_leases` (
  `image_key` text PRIMARY KEY NOT NULL,
  `token` text NOT NULL,
  `lease_until` integer NOT NULL
);
