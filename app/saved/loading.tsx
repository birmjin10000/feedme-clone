import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-label="저장한 글 불러오는 중" aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-8 w-40" />
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="flex flex-col gap-2">
              <Skeleton className="h-5 w-[60%]" />
              <Skeleton className="h-3.5 w-[30%]" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
