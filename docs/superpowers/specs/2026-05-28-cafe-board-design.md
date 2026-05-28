# Cafe Board Design

**Date:** 2026-05-28  
**Status:** Approved

## Goal

Add a private cafe-style board to the existing Next.js app so authenticated users can read posts, create new posts, edit their own posts, and delete their own posts.

## Scope

Included:

- Private board access for authenticated users only
- Post list page
- Post detail page
- Post creation page
- Post edit page
- Post deletion
- Ownership checks so only the author can edit or delete a post
- Prisma schema updates for board posts

Excluded:

- Comments
- Image uploads or attachments
- Search, filters, or pagination
- Rich text editor
- Likes, bookmarks, or reactions
- Public read access

## Product Rules

- A user must be signed in to view any board page.
- A user must be signed in to create, edit, or delete posts.
- Only the post author may edit or delete that post.
- Posts are visible only inside the protected area of the app.

## Information Architecture

The board will live inside the protected route group and reuse the existing auth gate.

Proposed routes:

- `/dashboard` - board home / post list
- `/dashboard/posts/new` - new post form
- `/dashboard/posts/[postId]` - post detail
- `/dashboard/posts/[postId]/edit` - edit form

This keeps the current `dashboard` entry point but turns it into the board landing page.

## Data Model

Add a `Post` model to Prisma.

Suggested fields:

- `id`: string primary key
- `title`: string
- `content`: text
- `authorId`: string foreign key to `User`
- `createdAt`: datetime with default now
- `updatedAt`: datetime updated automatically

Relations:

- `User` has many `Post`
- `Post` belongs to one `User`

## Rendering Approach

Use Server Components for board pages so the list and detail data are fetched on the server.

Use Server Actions for mutations so create, update, and delete happen in a single server round trip.

This matches the current app structure and the Next.js App Router guidance for fetching and mutating data.

## Behavior

### Board home

- Show a list of posts sorted by newest first.
- Show the title, author name or email, created time, and a short content preview.
- Provide a clear action to create a new post.

### Post detail

- Show the full title, content, author, created time, and updated time.
- If the current user is the author, show edit and delete actions.

### Create post

- Allow entering a title and content.
- Validate required fields on the server.
- Save the author from the current session, not from client input.
- Redirect to the new post detail page after success.

### Edit post

- Pre-fill the current title and content.
- Reject access if the user is not the author.
- Update the post and redirect back to the post detail page after success.

### Delete post

- Reject access if the user is not the author.
- Delete the post and return the user to the board list after success.

## Authorization Rules

Every mutation must verify both:

1. The user is authenticated
2. The authenticated user owns the target post when applicable

Ownership must be checked on the server before mutation.

## Error Handling

- If the user is not signed in, redirect to `/login`.
- If a post does not exist, show a not-found state.
- If the user is signed in but not the author, show an access denied state or throw a server-side authorization error.
- If validation fails, show field-level feedback and preserve the form values where possible.

## UX Notes

- Keep the board UI simple and readable.
- Reuse the existing component library and layout patterns already in the app.
- Prefer a clean list/detail/form structure over a heavy social-media layout.

## Testing / Verification

Verify the following manually after implementation:

- Signed-out users cannot access board routes
- Signed-in users can view the post list
- Signed-in users can create posts
- Only authors can see edit/delete controls
- Non-authors cannot edit or delete another user's post
- Redirects and empty states behave correctly

## Implementation Notes

- Keep the existing auth gate in `app/(protected)/layout.tsx`.
- Add board-specific data access helpers only if they simplify page components.
- Use `revalidatePath` after mutations so the list and detail pages stay fresh.
- Keep route and component names aligned with the current App Router conventions in this repository.
