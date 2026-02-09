import Link from "next/link";
import { Shield, Search } from "lucide-react";
import Button from "@/components/ui/Button";

export default function ProfileNotFound() {
  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
      <div className="text-center space-y-6 px-4">
        <div className="flex justify-center">
          <div className="w-20 h-20 rounded-full bg-gray-200 dark:bg-gray-800 flex items-center justify-center">
            <Search className="w-10 h-10 text-gray-400" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Profile Not Found
          </h1>
          <p className="text-gray-600 dark:text-gray-400 max-w-md">
            We haven&apos;t analyzed this profile yet. The profile will be created when their first tweet is fact-checked.
          </p>
        </div>
        <div className="flex justify-center gap-4">
          <Link href="/">
            <Button variant="primary">
              <Shield className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
