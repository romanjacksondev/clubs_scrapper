'use client';

import { Navbar, NavbarBrand, NavbarCollapse, NavbarLink, NavbarToggle } from 'flowbite-react';
import { signOut, useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export default function AppNavbar() {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === 'admin';

  async function handleSignOut() {
    await signOut({ redirect: false });
    router.replace('/');
  }

  return (
    <Navbar fluid>
      <NavbarBrand href="/">
        <span className="self-center text-xl font-semibold whitespace-nowrap dark:text-white">
          Clubs Scrapper
        </span>
      </NavbarBrand>
      <NavbarToggle />
      <NavbarCollapse>
        <NavbarLink href="/" active>
          Home
        </NavbarLink>
        {session && <NavbarLink href="/clubs">Clubs</NavbarLink>}
        {session && <NavbarLink href="/leagues">Leagues</NavbarLink>}
        {session && isAdmin && <NavbarLink href="/scrape">Scrape</NavbarLink>}
        {session && isAdmin && <NavbarLink href="/scrapes">Scrape Runs</NavbarLink>}
        {session ? (
          <button
            onClick={handleSignOut}
            className="text-sm text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
          >
            Sign out ({session.user?.name})
          </button>
        ) : (
          <NavbarLink href="/login">Sign in</NavbarLink>
        )}
      </NavbarCollapse>
    </Navbar>
  );
}
