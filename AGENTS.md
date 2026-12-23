<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Application conventions
- Author application pages, components, utilities, and tests in JavaScript (`.js`/`.jsx`); retain platform-managed TypeScript and framework entry/config files to preserve Lovable compatibility.
- Keep `/` as the welcome page and `/browse` as the original ordering overview so Get started adds an entry step without replacing existing ordering screens.
- Define leaf-page metadata through `pageMetadata` to keep each page's title and social descriptions consistent.
