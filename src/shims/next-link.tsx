import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link as RouterLink } from "react-router";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  prefetch?: boolean | null;
  scroll?: boolean;
  replace?: boolean;
};

/** next/link for the React Router website: same props, client-side navigation for links inside the site. */
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, scroll, replace, children, ...rest }, ref) {
  if (/^([a-z]+:|\/\/|#)/i.test(href)) {
    return <a ref={ref} href={href} {...rest}>{children}</a>;
  }
  return (
    <RouterLink ref={ref} to={href} replace={replace} state={scroll === false ? { keepScroll: true } : undefined} {...rest}>
      {children}
    </RouterLink>
  );
});

export default Link;
