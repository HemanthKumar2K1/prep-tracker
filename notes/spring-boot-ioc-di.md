# Spring Boot – IoC and Dependency Injection

## IoC and Dependency Injection

### What is Inversion of Control (IoC)?
IoC means the control of creating and managing application objects is transferred from application code to the Spring container.

Without Spring, a class may create its dependency directly:
```java
class OrderService {
    private final PaymentService paymentService = new PaymentService();
}
```

With Spring, both objects are managed as beans and Spring supplies the dependency:
```java
@Component
class PaymentService {
    public void pay() {
        System.out.println("Payment completed");
    }
}

@Service
class OrderService {
    private final PaymentService paymentService;

    public OrderService(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    public void placeOrder() {
        paymentService.pay();
    }
}
```

Spring creates the PaymentService bean, creates OrderService, injects the dependency, and manages their lifecycle.

**Remember:** IoC is the principle; Dependency Injection is a common way Spring implements it. IoC does not mean you must never use `new`: ordinary objects that are not Spring-managed can still be created normally.

### What is Dependency Injection (DI)? Explain its types.
DI means a class receives the objects it depends on from an external source, instead of creating those dependencies itself.

**1. Constructor injection (recommended)**
```java
@Service
class UserService {
    private final UserRepository repository;

    public UserService(UserRepository repository) {
        this.repository = repository;
    }
}
```
Dependencies are explicit and can be final. It is easy to unit test. With a single constructor, `@Autowired` is not required.

**2. Setter injection**
```java
@Service
class UserService {
    private UserRepository repository;

    @Autowired
    public void setRepository(UserRepository repository) {
        this.repository = repository;
    }
}
```
Useful for optional dependencies or dependencies that can be changed after construction.

**3. Field injection**
```java
@Service
class UserService {
    @Autowired
    private UserRepository repository;
}
```
Concise, but less explicit and harder to unit test without Spring reflection support. It also cannot be assigned to a final field through normal field injection.

Prefer constructor injection for required dependencies.

### Why do we use IoC and DI?
- Loose coupling: a consumer depends on an abstraction rather than constructing a concrete implementation.
- Testability: inject a mock or fake dependency during unit tests.
- Maintainability: replace implementations without changing the consumer.
- Centralized configuration and lifecycle management.

Example using an interface:
```java
interface PaymentService {
    void pay();
}

@Component
class UpiPaymentService implements PaymentService {
    public void pay() {
        System.out.println("UPI payment");
    }
}

@Service
class OrderService {
    private final PaymentService paymentService;

    public OrderService(PaymentService paymentService) {
        this.paymentService = paymentService;
    }
}
```

A unit test can pass a mock:
```java
PaymentService mockPayment = Mockito.mock(PaymentService.class);
OrderService service = new OrderService(mockPayment);
```

### What is a Spring Bean? How are beans created?
A bean is an object instantiated, assembled, and managed by the Spring IoC container.

Common stereotype annotations:
- `@Component`: generic component.
- `@Service`: business/service layer.
- `@Repository`: persistence/data-access layer; also participates in persistence exception translation.
- `@Controller`: Spring MVC controller.
- `@RestController`: REST controller (combines controller semantics with response-body behavior).

These are discovered through component scanning, commonly enabled by `@SpringBootApplication`.

Beans can also be declared explicitly:
```java
@Configuration
class AppConfig {
    @Bean
    ObjectMapper objectMapper() {
        return new ObjectMapper();
    }
}
```

Use `@Component` when you can annotate a class you own. Use `@Bean` for explicit factory/configuration logic and classes such as third-party library types that you cannot annotate.

### What is ApplicationContext?
`ApplicationContext` is Spring's IoC container. It creates and configures beans, resolves and injects dependencies, manages bean lifecycle and scopes, and exposes application infrastructure such as events and resources.

```java
@SpringBootApplication
public class MyApplication {
    public static void main(String[] args) {
        ApplicationContext context =
            SpringApplication.run(MyApplication.class, args);

        PaymentService service = context.getBean(PaymentService.class);
        service.pay();
    }
}
```

In normal application code, prefer injecting dependencies instead of repeatedly calling `getBean()`. `ApplicationContext` extends the more basic `BeanFactory` abstraction and adds application-level features.

### What is the default bean scope in Spring?
The default scope is **singleton**: one instance per bean definition per Spring IoC container. Multiple consumers injected with that bean normally share the same instance.

Other common scopes:
- `prototype`: the container creates a new instance each time that bean is requested from the container.
- `request`: one instance per HTTP request.
- `session`: one instance per HTTP session.
- `application`: one instance per ServletContext.

Singleton does not mean one instance across the entire JVM; it means one instance per bean definition per container. Singleton beans are often shared across threads, so avoid keeping mutable request-specific state in their fields.

### What happens when two beans of the same type are available? Explain @Primary and @Qualifier.
If two beans match a required type, Spring may not know which one to inject and can throw `NoUniqueBeanDefinitionException`.

```java
interface PaymentService {
    void pay();
}

@Component
@Primary
class UpiPaymentService implements PaymentService {
    public void pay() { System.out.println("UPI"); }
}

@Component
class CardPaymentService implements PaymentService {
    public void pay() { System.out.println("Card"); }
}
```

`@Primary` marks the preferred candidate when multiple candidates match.

To select a specific bean:
```java
@Service
class OrderService {
    private final PaymentService paymentService;

    public OrderService(
            @Qualifier("cardPaymentService") PaymentService paymentService) {
        this.paymentService = paymentService;
    }
}
```

By default, the component bean name is the class name with its first character lowercased. `@Qualifier` narrows the candidate explicitly and takes precedence over the primary preference for that injection point.

### How do you unit test a class that uses dependency injection?
Construct the class directly and pass a mock dependency. This tests the class without starting the Spring context.

```java
@ExtendWith(MockitoExtension.class)
class OrderServiceTest {
    @Mock
    PaymentService paymentService;

    @Test
    void placesOrder() {
        OrderService service = new OrderService(paymentService);
        service.placeOrder();
        verify(paymentService).pay();
    }
}
```

Use `@SpringBootTest` only when you need an integration test with the Spring application context; it is usually slower than a focused unit test.

## Quick Interview Revision

- IoC = control of object creation and lifecycle is inverted to the container.
- DI = dependencies are supplied from outside the class.
- Bean = object managed by Spring.
- `@Component` and its stereotypes are discovered by component scanning.
- `@Bean` registers the object returned by a configuration method.
- `ApplicationContext` = application-level IoC container.
- Default scope = singleton per bean definition per container.
- `@Primary` = preferred candidate; `@Qualifier` = select a specific candidate.
- Prefer constructor injection for required dependencies.
- DI makes unit testing easier because mocks can be passed directly.
