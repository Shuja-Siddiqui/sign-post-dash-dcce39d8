import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Trash2, CreditCard, Plus, Star } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { loadStripe, StripeElementsOptions } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';

interface PaymentMethod {
  id: string;
  type: string;
  card?: {
    brand: string;
    last4: string;
    exp_month: number;
    exp_year: number;
  };
  is_default: boolean;
}

interface CardsPaymentMethodsProps {
  userId: string;
  onCardSelect?: (paymentMethodId: string | null) => void;
  selectedCard?: string | null;
  showSelection?: boolean;
}

const AddCardForm = ({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    
    if (!stripe || !elements) return;
    
    setLoading(true);
    
    const cardElement = elements.getElement(CardElement);
    if (!cardElement) return;

    try {
      console.log('Attempting to create setup intent...');
      const { data, error } = await supabase.functions.invoke('create-setup-intent');
      console.log('Setup intent response:', { data, error });
      
      if (error) {
        console.error('Setup intent error:', error);
        throw error;
      }

      const { error: confirmError } = await stripe.confirmCardSetup(data.clientSecret, {
        payment_method: {
          card: cardElement,
        },
      });

      if (confirmError) {
        throw new Error(confirmError.message);
      }

      toast({
        title: "Success",
        description: "Card added successfully"
      });
      
      onSuccess();
    } catch (error) {
      console.error('Error adding card:', error);
      toast({
        title: "Error",
        description: "Failed to add card",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add New Card</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 border rounded-md">
            <CardElement
              options={{
                style: {
                  base: {
                    fontSize: '16px',
                    color: '#424770',
                    '::placeholder': {
                      color: '#aab7c4',
                    },
                  },
                },
              }}
            />
          </div>
          <div className="flex space-x-2">
            <Button type="submit" disabled={!stripe || loading}>
              {loading ? 'Adding...' : 'Add Card'}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

const CardsPaymentMethods = ({ userId, onCardSelect, selectedCard, showSelection = false }: CardsPaymentMethodsProps) => {
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddCard, setShowAddCard] = useState(false);
  const [stripePromise, setStripePromise] = useState<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    const initStripe = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('get-stripe-config');
        if (error) {
          console.error('Stripe config error:', error);
          throw error;
        }
        
        const stripe = await loadStripe(data.publishableKey);
        setStripePromise(stripe);
      } catch (error) {
        console.error('Error loading Stripe:', error);
        toast({
          title: "Error",
          description: "Failed to initialize payment system",
          variant: "destructive"
        });
      }
    };

    initStripe();
  }, []);

  const fetchPaymentMethods = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-payment-methods', {
        body: { userId }
      });

      if (error) throw error;
      setPaymentMethods(data.paymentMethods || []);
    } catch (error) {
      console.error('Error fetching payment methods:', error);
      toast({
        title: "Error",
        description: "Failed to load payment methods",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const removePaymentMethod = async (paymentMethodId: string) => {
    try {
      const { error } = await supabase.functions.invoke('remove-payment-method', {
        body: { paymentMethodId }
      });

      if (error) throw error;

      setPaymentMethods(prev => prev.filter(pm => pm.id !== paymentMethodId));
      
      // Clear selection if removed card was selected
      if (selectedCard === paymentMethodId && onCardSelect) {
        onCardSelect(null);
      }
      
      toast({
        title: "Success",
        description: "Payment method removed successfully"
      });
    } catch (error) {
      console.error('Error removing payment method:', error);
      toast({
        title: "Error",
        description: "Failed to remove payment method",
        variant: "destructive"
      });
    }
  };

  const setDefaultPaymentMethod = async (paymentMethodId: string) => {
    try {
      const { error } = await supabase.functions.invoke('set-default-payment-method', {
        body: { paymentMethodId }
      });

      if (error) throw error;

      setPaymentMethods(prev => prev.map(pm => ({
        ...pm,
        is_default: pm.id === paymentMethodId
      })));

      toast({
        title: "Success",
        description: "Default payment method updated"
      });
    } catch (error) {
      console.error('Error setting default payment method:', error);
      toast({
        title: "Error",
        description: "Failed to update default payment method",
        variant: "destructive"
      });
    }
  };

  const handleCardSelect = (paymentMethodId: string) => {
    if (onCardSelect) {
      onCardSelect(selectedCard === paymentMethodId ? null : paymentMethodId);
    }
  };

  const handleAddCardSuccess = () => {
    setShowAddCard(false);
    fetchPaymentMethods();
  };

  useEffect(() => {
    fetchPaymentMethods();
  }, [userId]);

  if (loading) {
    return <div className="text-center py-6">Loading payment methods...</div>;
  }

  const elementsOptions: StripeElementsOptions = {
    appearance: {
      theme: 'stripe',
    },
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Payment Methods</h3>
        {!showAddCard && (
          <Button onClick={() => setShowAddCard(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Card
          </Button>
        )}
      </div>

      {showAddCard && stripePromise && (
        <Elements stripe={stripePromise} options={elementsOptions}>
          <AddCardForm 
            onSuccess={handleAddCardSuccess}
            onCancel={() => setShowAddCard(false)}
          />
        </Elements>
      )}

      {paymentMethods.length === 0 && !showAddCard ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-8">
            <CreditCard className="w-12 h-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">No payment methods found</p>
            <Button onClick={() => setShowAddCard(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Card
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {paymentMethods.map((method) => (
            <Card 
              key={method.id} 
              className={`${method.is_default ? 'ring-2 ring-primary' : ''} ${
                showSelection && selectedCard === method.id ? 'ring-2 ring-blue-500' : ''
              } ${showSelection ? 'cursor-pointer hover:bg-accent' : ''}`}
              onClick={showSelection ? () => handleCardSelect(method.id) : undefined}
            >
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex items-center space-x-4">
                  <CreditCard className="w-8 h-8 text-muted-foreground" />
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-medium">
                        {method.card?.brand?.toUpperCase()} •••• {method.card?.last4}
                      </span>
                      {method.is_default && (
                        <Badge variant="secondary" className="flex items-center space-x-1">
                          <Star className="w-3 h-3" />
                          <span>Default</span>
                        </Badge>
                      )}
                      {showSelection && selectedCard === method.id && (
                        <Badge variant="default">Selected</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Expires {method.card?.exp_month}/{method.card?.exp_year}
                    </p>
                  </div>
                </div>
                {!showSelection && (
                  <div className="flex items-center space-x-2">
                    {!method.is_default && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDefaultPaymentMethod(method.id)}
                      >
                        Set Default
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removePaymentMethod(method.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default CardsPaymentMethods;