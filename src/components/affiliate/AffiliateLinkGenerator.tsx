import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Copy, Mail, MessageSquare, Link2, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AffiliateLink } from "@/types/affiliate";

interface AffiliateLinkGeneratorProps {
  installerName: string;
  installerId: string;
}

const AffiliateLinkGenerator = ({ installerName, installerId }: AffiliateLinkGeneratorProps) => {
  const [customMessage, setCustomMessage] = useState("");
  const [generatedLink, setGeneratedLink] = useState<AffiliateLink | null>(null);
  const { toast } = useToast();

  const [existingLinks] = useState<AffiliateLink[]>([
    {
      id: "1",
      installerId,
      installerName,
      code: "INST001_REF",
      url: `https://signpostdash.com/signup?ref=INST001_REF`,
      customMessage: "Join me on SignPost Dash for seamless sign management!",
      createdAt: new Date("2024-01-15"),
      isActive: true,
      analytics: {
        clicks: 45,
        signups: 12,
        approvals: 8,
        conversions: 8
      }
    }
  ]);

  const generateAffiliateLink = () => {
    const code = `${installerId.toUpperCase()}_${Date.now().toString().slice(-6)}`;
    const url = `https://signpostdash.com/signup?ref=${code}`;
    
    const newLink: AffiliateLink = {
      id: Date.now().toString(),
      installerId,
      installerName,
      code,
      url,
      customMessage,
      createdAt: new Date(),
      isActive: true,
      analytics: {
        clicks: 0,
        signups: 0,
        approvals: 0,
        conversions: 0
      }
    };

    setGeneratedLink(newLink);
    toast({
      title: "Affiliate Link Generated!",
      description: "Your unique referral link is ready to share.",
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Link copied to clipboard.",
    });
  };

  const emailTemplate = `Subject: Join me on SignPost Dash - Streamlined Sign Management

Hi [Agent Name],

I hope this email finds you well! I wanted to share something that I think could really benefit your real estate business.

I've been using SignPost Dash for my sign installation services, and it's been a game-changer. The platform makes managing sign installations and removals incredibly efficient, and I'd love to work with you as your default installer.

${customMessage || "I believe we could create a great partnership that saves you time and ensures your signs are always handled professionally."}

You can sign up here: ${generatedLink?.url || "[Your referral link will appear here]"}

When you sign up through this link, you'll have the option to set me as your preferred installer, which means:
• Priority service for all your sign needs
• Streamlined communication and scheduling
• Consistent, reliable service you can count on

I'd be happy to discuss how we can work together to make your sign management even smoother.

Best regards,
${installerName}`;

  const smsTemplate = `Hi [Agent Name]! It's ${installerName}. I've been using SignPost Dash for sign installations and would love to be your go-to installer. Check it out: ${generatedLink?.url || "[Link]"} - you can set me as your preferred installer when you sign up. Let me know if you have questions!`;

  return (
    <div className="space-y-6">
      {/* Link Generator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Link2 className="w-5 h-5 mr-2" />
            Generate Affiliate Link
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="customMessage">Custom Message (Optional)</Label>
            <Textarea
              id="customMessage"
              placeholder="Add a personal message to include in your outreach..."
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="min-h-20"
            />
          </div>

          <Button onClick={generateAffiliateLink} className="w-full">
            Generate New Referral Link
          </Button>

          {generatedLink && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-green-800">Your Referral Link:</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(generatedLink.url)}
                >
                  <Copy className="w-4 h-4 mr-1" />
                  Copy
                </Button>
              </div>
              <div className="text-sm text-green-700 break-all font-mono bg-white p-2 rounded border">
                {generatedLink.url}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Outreach Templates */}
      <Card>
        <CardHeader>
          <CardTitle>Outreach Templates</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="email" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="email">
                <Mail className="w-4 h-4 mr-2" />
                Email Template
              </TabsTrigger>
              <TabsTrigger value="sms">
                <MessageSquare className="w-4 h-4 mr-2" />
                SMS Template
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="email" className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-medium">Email Template</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(emailTemplate)}
                >
                  <Copy className="w-4 h-4 mr-1" />
                  Copy Template
                </Button>
              </div>
              <Textarea
                value={emailTemplate}
                readOnly
                className="min-h-64 text-sm"
              />
            </TabsContent>
            
            <TabsContent value="sms" className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-medium">SMS Template</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(smsTemplate)}
                >
                  <Copy className="w-4 h-4 mr-1" />
                  Copy Template
                </Button>
              </div>
              <Textarea
                value={smsTemplate}
                readOnly
                className="min-h-24 text-sm"
              />
              <div className="text-xs text-gray-500">
                Character count: {smsTemplate.length}/160
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Existing Links Analytics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <TrendingUp className="w-5 h-5 mr-2" />
            Link Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {existingLinks.map((link) => (
              <div key={link.id} className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <Badge variant="outline">{link.code}</Badge>
                    <Badge className={link.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                      {link.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyToClipboard(link.url)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                
                <div className="grid grid-cols-4 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-blue-600">{link.analytics.clicks}</div>
                    <div className="text-xs text-gray-500">Clicks</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-green-600">{link.analytics.signups}</div>
                    <div className="text-xs text-gray-500">Sign-ups</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-purple-600">{link.analytics.approvals}</div>
                    <div className="text-xs text-gray-500">Approvals</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-orange-600">
                      {link.analytics.clicks > 0 ? Math.round((link.analytics.conversions / link.analytics.clicks) * 100) : 0}%
                    </div>
                    <div className="text-xs text-gray-500">Conversion</div>
                  </div>
                </div>
                
                {link.customMessage && (
                  <div className="mt-3 p-2 bg-gray-50 rounded text-sm">
                    <span className="font-medium">Message: </span> 
                    {link.customMessage}
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AffiliateLinkGenerator;
